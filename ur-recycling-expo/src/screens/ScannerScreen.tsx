import { Ionicons } from '@expo/vector-icons';
import { CameraView } from 'expo-camera';
import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Animated, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { scanErrorMessage } from '../api/scanner';
import type { CatalogId } from '../api/scanner';
import { ScanResultSheet } from '../components/ScanResultSheet';
import { useItemScanner } from '../hooks/useItemScanner';
import type { Rect, ScanFrame } from '../data/scanCrop';
import { colors } from '../theme/colors';

type Props = {
  consent: boolean;
  auto: boolean;
  onAutoChange: (value: boolean) => void;
  onConsent: () => void;
  onBack: () => void;
  onSeeMore: (id: CatalogId) => void;
  onBrowseCatalog: () => void;
  onAskChat: (draft: string) => void;
};

function Action({ label, onPress, secondary = false }: {
  label: string; onPress: () => void; secondary?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" style={[styles.action, secondary && styles.secondary]} onPress={onPress}>
      <Text style={[styles.actionText, secondary && styles.darkText]}>{label}</Text>
    </Pressable>
  );
}

export function ScannerScreen({ consent, auto, onAutoChange, onConsent, onBack, onSeeMore, onBrowseCatalog, onAskChat }: Props) {
  const layout = useRef<Partial<Record<'preview' | 'live' | 'guideWrap' | 'frame', Rect>>>({});
  const { attachCamera, ...scan } = useItemScanner(!consent, auto, onAutoChange, (): ScanFrame | undefined => {
    const { preview, live, guideWrap, frame } = layout.current;
    if (!preview?.width || !preview.height || !live || !guideWrap || !frame?.width || !frame.height) return undefined;
    return { preview, guide: {
      ...frame,
      x: live.x + guideWrap.x + frame.x,
      y: live.y + guideWrap.y + frame.y,
    } };
  });
  const { phase, permission, cameraReady, cameraDidFail } = scan;
  const result = phase.kind === 'result' ? phase.result : null;
  const [sheet] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!result) {
      sheet.setValue(0);
      return;
    }
    AccessibilityInfo.announceForAccessibility('Scan complete. ' + result.item_name);
    let live = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (!live) return;
      if (reduce) sheet.setValue(1);
      else Animated.timing(sheet, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    }).catch(() => {
      if (live) sheet.setValue(1);
    });
    return () => { live = false; };
  }, [result, sheet]);

  const cameraVisible = consent && scan.foreground && permission?.granted &&
    scan.cameraEnabled && !scan.cameraFailed && !scan.photoUri;
  useEffect(() => {
    if (!cameraVisible || cameraReady) return;
    const timer = setTimeout(cameraDidFail, 10_000);
    return () => clearTimeout(timer);
  }, [cameraVisible, cameraReady, cameraDidFail]);

  const status = scan.countdown ? 'Auto capture in ' + scan.remaining + 's' :
    scan.cameraReady ? (scan.auto ? 'Auto scan paused' : 'Manual capture') : 'Starting camera…';

  return (
    <View style={styles.root} onLayout={({ nativeEvent }) => { layout.current.preview = nativeEvent.layout; }}>
      {cameraVisible && (
        <CameraView ref={attachCamera} style={StyleSheet.absoluteFill} facing="back"
          responsiveOrientationWhenOrientationLocked
          enableTorch={scan.torch && !result && phase.kind !== 'error'} onCameraReady={scan.cameraDidLoad} onMountError={scan.cameraDidFail} />
      )}
      {scan.photoUri && (
        <Image source={{ uri: scan.photoUri }} cachePolicy="none" contentFit="cover" style={StyleSheet.absoluteFill} />
      )}
      <View style={styles.top}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back to home" onPress={onBack} style={styles.round}>
          <Ionicons name="chevron-back" color="white" size={24} />
        </Pressable>
        <Text accessibilityRole="header" style={styles.title}>Scan Item</Text>
        {cameraVisible && !scan.working && scan.cameraReady ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Flashlight" accessibilityState={{ selected: scan.torch }}
            onPress={scan.toggleTorch} style={[styles.round, scan.torch && styles.active]}>
            <Ionicons name={scan.torch ? 'flashlight' : 'flashlight-outline'} color="white" size={22} />
          </Pressable>
        ) : <View style={styles.roundSpace} />}
      </View>
      {!consent ? (
        <ScrollView contentContainerStyle={styles.panelWrap}>
          <View style={styles.panel}>
            <Ionicons name="scan-outline" color={colors.darkGreen} size={29} />
            <Text style={styles.heading}>Scan one item at a time</Text>
            <Text style={styles.body}>The area inside the camera guides is sent to your scan server and Google Gemini. If you choose a library photo, the entire photo is analyzed.</Text>
            <Text style={styles.body}>Auto scan takes one photo after a short countdown. You can turn it off at any time.</Text>
            <Action label="Continue to scanner" onPress={onConsent} />
          </View>
        </ScrollView>
      ) : result ? (
        <Animated.View style={[styles.sheet, {
          opacity: sheet,
          transform: [{ translateY: sheet.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }],
        }]}>
          <ScanResultSheet key={result.request_id} result={result} photoUri={scan.photoUri}
            onScanAgain={scan.scanAgain} onAskChat={onAskChat} onSeeMore={onSeeMore} onBrowseCatalog={onBrowseCatalog} />
        </Animated.View>
      ) : phase.kind === 'error' ? (
        <ScrollView contentContainerStyle={styles.panelWrap}>
          <View style={styles.panel}>
            <Ionicons name="alert-circle-outline" color={colors.darkGreen} size={26} />
            <Text style={styles.heading} accessibilityRole="alert">Scan paused</Text>
            <Text style={styles.body}>{scanErrorMessage(phase.code)}</Text>
            {scan.photoUri && !['invalid_image', 'invalid_upload', 'image_too_large', 'blocked', 'rate_limited'].includes(phase.code)
              && <Action label="Retry analysis" onPress={scan.retry} />}
            <Action label="Scan Again" onPress={scan.scanAgain} secondary />
          </View>
        </ScrollView>
      ) : scan.working ? (
        <View style={styles.panelWrap}>
          <View style={styles.panel} accessibilityLiveRegion="polite">
            <ActivityIndicator color={colors.darkGreen} size="large" />
            <Text style={styles.heading}>{phase.kind === 'analyzing' ? 'Analyzing item…' :
              phase.kind === 'picking' ? 'Waiting for a photo…' : 'Capturing photo…'}</Text>
            {phase.kind !== 'picking' && <Action label="Cancel" onPress={scan.cancel} secondary />}
          </View>
        </View>
      ) : cameraVisible ? (
        <View style={styles.live} onLayout={({ nativeEvent }) => { layout.current.live = nativeEvent.layout; }}>
          <View style={styles.guideWrap} pointerEvents="none"
            onLayout={({ nativeEvent }) => { layout.current.guideWrap = nativeEvent.layout; }}>
            <View style={styles.frame} accessible={false}
              onLayout={({ nativeEvent }) => { layout.current.frame = nativeEvent.layout; }}>
              <View style={[styles.corner, styles.topLeft]} />
              <View style={[styles.corner, styles.topRight]} />
              <View style={[styles.corner, styles.bottomLeft]} />
              <View style={[styles.corner, styles.bottomRight]} />
            </View>
          </View>
          <View style={styles.controls}>
            <Text style={styles.instruction}>Position one item in the frame.</Text>
            <Text style={styles.status}>{status}</Text>
            <View style={styles.controlRow}>
              <Pressable accessibilityRole="button" accessibilityLabel="Choose a photo from your library" accessibilityHint="Analyzes the entire selected photo"
                style={styles.round} onPress={scan.choosePhoto}>
                <Ionicons name="images-outline" color="white" size={23} />
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Capture photo" disabled={!scan.cameraReady}
                accessibilityState={{ disabled: !scan.cameraReady }} style={[styles.shutter, !scan.cameraReady && styles.disabled]}
                onPress={scan.capture}>
                <View style={styles.shutterCenter} />
              </Pressable>
              <Pressable accessibilityRole="switch" accessibilityLabel="Automatic scanning"
                accessibilityState={{ checked: scan.auto }} onPress={scan.toggleAuto}
                style={[styles.round, scan.auto && styles.active]}>
                <Ionicons name="timer-outline" color="white" size={23} />
              </Pressable>
            </View>
          </View>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.panelWrap}>
          <View style={styles.panel}>
            <Text style={styles.heading}>{!scan.cameraEnabled || scan.cameraFailed ? 'Camera unavailable' :
              !permission ? 'Checking camera access…' : permission.granted ? 'Camera paused' : 'Allow camera access'}</Text>
            <Text style={styles.body}>Use the rear camera to scan an item or choose an existing photo.</Text>
            {scan.cameraEnabled && scan.cameraFailed && <Action label="Retry camera" onPress={scan.retryCamera} />}
            {scan.cameraEnabled && !scan.cameraFailed && permission && !permission.granted && (
              <Action label={permission.canAskAgain ? 'Allow camera' : 'Open Settings'}
                onPress={() => void (permission.canAskAgain ? scan.requestPermission() : Linking.openSettings()).catch(() => undefined)} />
            )}
            <Action label="Choose photo" onPress={scan.choosePhoto} secondary />
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#151816' },
  top: { minHeight: 58, padding: 8, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', backgroundColor: 'rgba(17,24,19,0.78)' },
  title: { fontSize: 23, fontWeight: '800', color: colors.background },
  live: { flex: 1 },
  guideWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 100 },
  frame: { width: '70%', maxWidth: 280, height: '77%', maxHeight: 280 },
  corner: { position: 'absolute', width: '24%', height: '24%', borderColor: '#FFFFFF' },
  topLeft: { top: 0, left: 0, borderTopWidth: 5, borderLeftWidth: 5, borderTopLeftRadius: 20 },
  topRight: { top: 0, right: 0, borderTopWidth: 5, borderRightWidth: 5, borderTopRightRadius: 20 },
  bottomLeft: { bottom: 0, left: 0, borderBottomWidth: 5, borderLeftWidth: 5, borderBottomLeftRadius: 20 },
  bottomRight: { bottom: 0, right: 0, borderBottomWidth: 5, borderRightWidth: 5, borderBottomRightRadius: 20 },
  controls: { padding: 12, gap: 6, alignItems: 'center', backgroundColor: 'rgba(17,24,19,0.78)' },
  instruction: { color: 'white', fontSize: 16, textAlign: 'center', fontWeight: '700' },
  status: { color: colors.background, textAlign: 'center', fontSize: 14 },
  controlRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 24 },
  round: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.darkGreen,
    alignItems: 'center', justifyContent: 'center' },
  roundSpace: { width: 46 },
  active: { backgroundColor: colors.green, borderColor: colors.background, borderWidth: 1 },
  shutter: { width: 65, height: 65, borderRadius: 33, borderWidth: 3, borderColor: 'white',
    alignItems: 'center', justifyContent: 'center' },
  shutterCenter: { width: 49, height: 49, borderRadius: 25, backgroundColor: colors.background },
  disabled: { opacity: 0.45 },
  sheet: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(12,20,14,0.28)' },
  panelWrap: { flexGrow: 1, justifyContent: 'center', padding: 18 },
  panel: { alignSelf: 'center', backgroundColor: colors.background, borderRadius: 24, padding: 18, gap: 12,
    width: '100%', maxWidth: 440 },
  heading: { fontSize: 21, fontWeight: '800', color: colors.darkGreen },
  body: { color: colors.darkGreen, fontSize: 15, lineHeight: 22 },
  action: { backgroundColor: colors.darkGreen, minHeight: 46, borderRadius: 16, padding: 8,
    alignItems: 'center', justifyContent: 'center' },
  actionText: { color: colors.background, fontWeight: '700', fontSize: 15, textAlign: 'center' },
  secondary: { backgroundColor: colors.card },
  darkText: { color: colors.darkGreen },
});
