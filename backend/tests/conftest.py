import io

from PIL import Image

from app.settings import DEFAULT_API_BASE, DEFAULT_MODEL, Settings


def settings(**overrides) -> Settings:
    values = {
        "api_key": "test-key",
        "model": DEFAULT_MODEL,
        "api_base": DEFAULT_API_BASE,
        "rate_limit_count": 100,
        "rate_limit_window_seconds": 60,
    }
    values.update(overrides)
    return Settings(**values)


def jpeg_bytes(color: tuple[int, int, int] = (40, 120, 70), size: tuple[int, int] = (640, 480)) -> bytes:
    image = Image.new("RGB", size, color)
    buffer = io.BytesIO()
    image.save(buffer, format="JPEG")
    return buffer.getvalue()


def model_payload(**overrides) -> dict:
    payload = {
        "item_name": "plastic water bottle",
        "primary_material": "plastic",
        "additional_materials": [],
        "catalog_material_id": "plastic",
        "identification_status": "identified",
        "contamination_status": "none_visible",
        "visible_observations": ["Clear bottle with a blue cap."],
        "requires_clarification": False,
        "follow_up_questions": [],
        "uncertainty_reason": None,
    }
    payload.update(overrides)
    return payload
