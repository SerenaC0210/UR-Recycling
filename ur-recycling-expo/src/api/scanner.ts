export const catalogIds = ['plastic', 'aluminum', 'cardboard', 'glass', 'paper', 'steel', 'batteries', 'ink-cartridges'] as const;
const identificationStatuses = ['identified', 'needs_clarification', 'unknown', 'multiple_objects', 'unsupported'] as const;
const contaminationStatuses = ['visible', 'none_visible', 'unknown', 'not_applicable'] as const;

export type CatalogId = typeof catalogIds[number];

export type ScanResult = {
  request_id: string;
  item_name: string;
  primary_material: string;
  additional_materials: string[];
  catalog_material_id: CatalogId | null;
  special_catalog_id?: 'batteries' | 'ink-cartridges' | null;
  identification_status: typeof identificationStatuses[number];
  contamination_status: typeof contaminationStatuses[number];
  contamination_note: string;
  visible_observations: string[];
  requires_clarification: boolean;
  follow_up_questions: string[];
  uncertainty_reason: string | null;
  policy_note: string;
  source: 'gemini';
};

export class ScanError extends Error {
  readonly code: string;

  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function textList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === 'string');
}

function includes(values: readonly string[], value: unknown): boolean {
  return typeof value === 'string' && values.includes(value);
}

export function parseScanResult(value: unknown): ScanResult {
  if (
    !record(value) || value.source !== 'gemini' ||
    typeof value.request_id !== 'string' || typeof value.item_name !== 'string' ||
    typeof value.primary_material !== 'string' || typeof value.contamination_note !== 'string' ||
    typeof value.policy_note !== 'string' || typeof value.requires_clarification !== 'boolean' ||
    !textList(value.additional_materials) || !textList(value.visible_observations) ||
    !textList(value.follow_up_questions) ||
    (value.uncertainty_reason !== null && typeof value.uncertainty_reason !== 'string') ||
    (value.catalog_material_id !== null && !includes(catalogIds, value.catalog_material_id)) ||
    (value.special_catalog_id != null && !includes(['batteries', 'ink-cartridges'], value.special_catalog_id)) ||
    !includes(identificationStatuses, value.identification_status) ||
    !includes(contaminationStatuses, value.contamination_status)
  ) {
    throw new ScanError('invalid_response');
  }
  return value as ScanResult;
}

type FetchScan = (url: string, init: RequestInit) => Promise<Response>;

export async function submitScan(
  baseUrl: string | undefined,
  body: FormData,
  signal: AbortSignal,
  fetchScan: FetchScan,
  timeoutMs = 50_000,
): Promise<ScanResult> {
  let endpoint: URL;
  try {
    endpoint = new URL(baseUrl?.trim() ?? '');
    if (!['http:', 'https:'].includes(endpoint.protocol) || endpoint.username ||
      endpoint.password || endpoint.search || endpoint.hash) throw new Error();
    endpoint.pathname = endpoint.pathname.replace(/\/+$/, '') + '/scan';
  } catch {
    throw new ScanError('not_configured');
  }

  const request = new AbortController();
  let timedOut = false;
  const cancel = () => request.abort();
  signal.addEventListener('abort', cancel, { once: true });
  const timer = setTimeout(() => {
    timedOut = true;
    request.abort();
  }, timeoutMs);

  try {
    if (signal.aborted) throw new ScanError('cancelled');
    const response = await fetchScan(endpoint.toString(), {
      method: 'POST',
      body,
      signal: request.signal,
    });
    const payload: unknown = await response.json().catch(() => null);
    if (timedOut || signal.aborted) throw new ScanError('cancelled');
    if (!response.ok) {
      const detail = record(payload) && record(payload.detail) ? payload.detail : null;
      throw new ScanError(response.status === 429 ? 'rate_limited' :
        typeof detail?.code === 'string' ? detail.code : 'server_error');
    }
    return parseScanResult(payload);
  } catch (error) {
    if (signal.aborted) throw new ScanError('cancelled');
    if (timedOut) throw new ScanError('timeout');
    if (error instanceof ScanError) throw error;
    throw new ScanError('network');
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', cancel);
  }
}

export function scanErrorMessage(code: string): string {
  switch (code) {
    case 'not_configured': return 'Set the scanner server address in Expo, then restart Expo.';
    case 'network': return 'Could not reach your scan server. Check that your phone and laptop share Wi-Fi and the scanner server is running.';
    case 'timeout':
    case 'upload_timeout': return 'The scan took too long. Check your connection and try again.';
    case 'rate_limited': return 'The scanner reached its request limit. Wait a minute before trying again. If it still fails, check the Gemini project quota.';
    case 'missing_api_key':
    case 'invalid_api_key_header':
    case 'invalid_api_key': return 'The scan server needs a working Gemini key. Check the backend configuration on your laptop.';
    case 'invalid_model':
    case 'unknown_model':
    case 'missing_model': return 'The scan server needs an available Gemini model.';
    case 'image_too_large':
    case 'invalid_image':
    case 'invalid_upload':
    case 'blocked': return 'This photo could not be analyzed. Try a clear photo of one item.';
    case 'camera': return 'Could not take a photo. Try again or choose a photo from your library.';
    case 'picker': return 'Could not open your photo library. Check access in Settings or try the camera.';
    default: return 'Analysis is temporarily unavailable. Try again in a moment.';
  }
}

export function canAutoCapture(phase: string, foreground: boolean, cameraReady: boolean) {
  return phase === 'ready' && foreground && cameraReady;
}

export function scheduleAutoCapture(deadline: number, capture: () => void): () => void {
  const timer = setTimeout(capture, Math.max(0, deadline - Date.now()));
  return () => clearTimeout(timer);
}
