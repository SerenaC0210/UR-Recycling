"""In-memory image checks. Submitted photos are not stored."""

from __future__ import annotations

import io

from PIL import Image, ImageOps

MAX_PIXELS = 24_000_000
ALLOWED_FORMATS = ("JPEG", "PNG", "WEBP")

MAX_EDGE = 1280
JPEG_QUALITY = 82


class ImageRejected(Exception):
    def __init__(self, message: str, code: str = "invalid_image") -> None:
        super().__init__(message)
        self.message = message
        self.code = code


def prepare_jpeg(data: bytes, max_bytes: int) -> bytes:
    """Validate, resize, and recompress an upload into a small JPEG."""

    if not data:
        raise ImageRejected("The uploaded image was empty.")
    if len(data) > max_bytes:
        raise ImageRejected(
            f"That image is too large. Use a single photo up to {max_bytes:,} bytes.",
            code="image_too_large",
        )
    try:
        with Image.open(io.BytesIO(data), formats=ALLOWED_FORMATS) as incoming:
            if incoming.width * incoming.height > MAX_PIXELS:
                raise ImageRejected("The photo exceeds 24 megapixels.", "image_too_large")
            if getattr(incoming, "is_animated", False):
                raise ImageRejected("Upload a single still image.")
            image = ImageOps.exif_transpose(incoming)
            image.thumbnail((MAX_EDGE, MAX_EDGE), Image.Resampling.LANCZOS)
            if "A" in image.getbands() or "transparency" in image.info:
                rgba = image.convert("RGBA")
                rgb = Image.new("RGB", rgba.size, "white")
                rgb.paste(rgba, mask=rgba.getchannel("A"))
            else:
                rgb = image.convert("RGB")

            rgb.info.clear()
            output = io.BytesIO()
            rgb.save(output, format="JPEG", quality=JPEG_QUALITY, optimize=True)
            return output.getvalue()
    except Image.DecompressionBombError as exc:
        raise ImageRejected("The photo exceeds 24 megapixels.", "image_too_large") from exc
    except (OSError, ValueError, SyntaxError, OverflowError) as exc:
        raise ImageRejected("The file was not a readable JPEG, PNG, or WebP image.") from exc
