import { CameraView, useCameraPermissions } from 'expo-camera';
import { fetch as expoFetch } from 'expo/fetch';
import { File } from 'expo-file-system';
import * as Haptics from 'expo-haptics';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { canAutoCapture, ScanError, scheduleAutoCapture, submitScan } from '../api/scanner';
import type { ScanResult } from '../api/scanner';
import { scanCrop } from '../data/scanCrop';
import type { ScanFrame } from '../data/scanCrop';

const AUTO_DELAY = 7000;

type Photo = { uri: string; width: number; height: number };
type Phase =
  | { kind: 'ready' | 'capturing' | 'picking' | 'analyzing' }
  | { kind: 'error'; code: string }
  | { kind: 'result'; result: ScanResult };

function removeCacheFile(uri: string) {
  try {
    new File(uri).delete();
  } catch {
    // The operating system may have already cleared the cached photo.
  }
}

async function preparePhoto(photo: Photo, frame?: ScanFrame) {
  const image = ImageManipulator.manipulate(photo.uri);
  // Decode first so the crop uses the same oriented pixel grid as the manipulator.
  const decoded = await image.renderAsync();
  const crop = frame ? scanCrop(frame, decoded) : null;
  const size = crop ?? decoded;
  const output = ImageManipulator.manipulate(decoded);
  if (crop) output.crop(crop);
  if (Math.max(size.width, size.height) > 1280) {
    output.resize(size.width >= size.height ? { width: 1280 } : { height: 1280 });
  }
  const rendered = await output.renderAsync();
  return rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.78 });
}

export function useItemScanner(initiallyArmed: boolean, auto: boolean, setAuto: (value: boolean) => void,
  getScanFrame: () => ScanFrame | undefined) {
  const [permission, requestPermission, refreshPermission] = useCameraPermissions();
  const [phase, setPhase] = useState<Phase>({ kind: 'ready' });
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraFailed, setCameraFailed] = useState(false);
  const [foreground, setForeground] = useState(AppState.currentState !== 'background' && AppState.currentState !== 'inactive');
  const [armed, setArmed] = useState(initiallyArmed);
  const [remaining, setRemaining] = useState(AUTO_DELAY / 1000);
  const [torch, setTorch] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(null);

  const armedRef = useRef(initiallyArmed);
  const arm = useCallback((value: boolean) => {
    armedRef.current = value;
    setArmed(value);
    if (value) setRemaining(AUTO_DELAY / 1000);
  }, []);
  const camera = useRef<CameraView>(null);
  const attachCamera = useCallback((view: CameraView | null) => {
    camera.current = view;
  }, []);
  const mounted = useRef(false);
  const current = useRef<{ controller: AbortController; picking: boolean } | null>(null);
  const photoRef = useRef<string | null>(null);
  const cameraEnabled = Platform.OS === 'ios' || Platform.OS === 'android';
  const cameraDidFail = useCallback(() => {
    setCameraReady(false);
    setCameraFailed(true);
    arm(false);
  }, [arm]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      current.current?.controller.abort();
      if (photoRef.current) removeCacheFile(photoRef.current);
      photoRef.current = null;
    };
  }, []);

  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => {
      setForeground(state === 'active');
      if (state === 'active') {
        void refreshPermission().catch(() => undefined);
      } else {
        setCameraReady(false);
        setTorch(false);
        armedRef.current = false;
        setArmed(false);
        if (!current.current?.picking) current.current?.controller.abort();
      }
    });
    return () => listener.remove();
  }, [refreshPermission]);

  function isLive(signal: AbortSignal) {
    return mounted.current && !signal.aborted;
  }

  function clearPhoto() {
    if (photoRef.current) removeCacheFile(photoRef.current);
    photoRef.current = null;
    setPhotoUri(null);
  }

  async function run(source: 'camera' | 'library' | 'retry') {
    if (current.current || !foreground) return;
    const view = camera.current;
    if (source === 'camera' && (!view || !cameraReady)) return;
    if (source === 'retry' && !photoRef.current) return;

    const previous = photoRef.current;
    const controller = new AbortController();
    const job = { controller, picking: source === 'library' };
    current.current = job;
    arm(false);
    let failure = 'invalid_image';
    let rawCameraUri: string | undefined;
    try {
      let preparedUri = previous;
      if (source !== 'retry') {
        clearPhoto();
        let input: Photo | undefined;
        let frame: ScanFrame | undefined;
        if (source === 'camera') {
          failure = 'camera';
          frame = getScanFrame();
          if (!frame) throw new ScanError('camera');
          setPhase({ kind: 'capturing' });
          input = await view?.takePictureAsync({ quality: 0.8, exif: false, skipProcessing: false });
          rawCameraUri = input?.uri;
        } else {
          setPhase({ kind: 'picking' });
          failure = 'picker';
          const picked = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsMultipleSelection: false,
            exif: false,
          });
          job.picking = false;
          if (picked.canceled) return;
          input = picked.assets[0];
        }
        if (!input || !isLive(controller.signal)) return;
        setPhase({ kind: 'analyzing' });
        failure = 'invalid_image';
        preparedUri = (await preparePhoto(input, frame)).uri;
        if (!isLive(controller.signal)) {
          removeCacheFile(preparedUri);
          return;
        }
        photoRef.current = preparedUri;
        setCameraReady(false);
        setTorch(false);
        setPhotoUri(preparedUri);
      }

      if (!preparedUri || !isLive(controller.signal)) return;
      setPhase({ kind: 'analyzing' });
      const file = new File(preparedUri);
      if (file.size > 6_000_000) throw new ScanError('image_too_large');
      const body = new FormData();
      body.append('image', file, 'scan.jpg');
      const result = await submitScan(
        process.env.EXPO_PUBLIC_SCANNER_BACKEND_URL,
        body,
        controller.signal,
        expoFetch,
      );
      if (!isLive(controller.signal)) return;
      setPhase({ kind: 'result', result });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    } catch (error) {
      if (isLive(controller.signal)) {
        setPhase({ kind: 'error', code: error instanceof ScanError ? error.code : failure });
      }
    } finally {
      if (rawCameraUri) removeCacheFile(rawCameraUri);
      current.current = null;
      if (mounted.current) {
        if (controller.signal.aborted) clearPhoto();
        setPhase((last) => ['picking', 'capturing', 'analyzing'].includes(last.kind) ? { kind: 'ready' } : last);
      }
    }
  }

  // Read the latest camera and phase from the countdown callback.
  const captureRef = useRef(run);
  useEffect(() => {
    captureRef.current = run;
  });

  const countdown = auto && armed && canAutoCapture(phase.kind, foreground, cameraReady);
  useEffect(() => {
    if (!countdown) return;
    const deadline = Date.now() + AUTO_DELAY;
    const tick = () => setRemaining(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    const interval = setInterval(tick, 200);
    const cancelTimer = scheduleAutoCapture(deadline, () => {
      if (armedRef.current && AppState.currentState === 'active') void captureRef.current('camera');
    });
    return () => {
      clearInterval(interval);
      cancelTimer();
    };
  }, [countdown]);

  return {
    permission,
    requestPermission: async () => {
      const response = await requestPermission();
      if (mounted.current && response.granted) arm(auto);
    },
    phase, foreground, attachCamera, cameraEnabled,
    cameraReady, cameraFailed, torch, auto, countdown, remaining, photoUri,
    working: phase.kind === 'analyzing' || phase.kind === 'capturing' || phase.kind === 'picking',
    cameraDidLoad: () => setCameraReady(true),
    cameraDidFail,
    retryCamera: () => {
      setCameraFailed(false);
      arm(false);
    },
    toggleTorch: () => setTorch((value) => !value),
    toggleAuto: () => {
      arm(!auto);
      setAuto(!auto);
    },
    capture: () => void run('camera'),
    choosePhoto: () => void run('library'),
    retry: () => void run('retry'),
    cancel: () => current.current?.controller.abort(),
    scanAgain: () => {
      clearPhoto();
      setPhase({ kind: 'ready' });
      arm(auto);
    },
  };
}
