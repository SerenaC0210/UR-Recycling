export type Size = { width: number; height: number };
export type Rect = Size & { x: number; y: number };
export type ScanFrame = { preview: Size; guide: Rect };

// Invert the native camera's centered aspect-fill transform.
export function scanCrop({ preview, guide }: ScanFrame, photo: Size) {
  if (![preview.width, preview.height, guide.width, guide.height, photo.width, photo.height]
    .every((value) => Number.isFinite(value) && value > 0) ||
    !Number.isFinite(guide.x) || !Number.isFinite(guide.y)) {
    throw new RangeError('Invalid scan frame');
  }

  const scale = Math.max(preview.width / photo.width, preview.height / photo.height);
  const offsetX = (photo.width * scale - preview.width) / 2;
  const offsetY = (photo.height * scale - preview.height) / 2;
  const left = Math.ceil((Math.max(0, guide.x) + offsetX) / scale);
  const top = Math.ceil((Math.max(0, guide.y) + offsetY) / scale);
  const right = Math.min(photo.width, Math.floor((Math.min(preview.width, guide.x + guide.width) + offsetX) / scale));
  const bottom = Math.min(photo.height, Math.floor((Math.min(preview.height, guide.y + guide.height) + offsetY) / scale));
  if (right <= left || bottom <= top) throw new RangeError('Scan frame is outside the photo');
  return { originX: left, originY: top, width: right - left, height: bottom - top };
}

