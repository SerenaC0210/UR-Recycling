import asyncio
import io
import logging
from pathlib import Path

import httpx
import pytest
from PIL import Image

from fastapi.testclient import TestClient

from app.gemini import GeminiError
from app.main import create_app
from tests.conftest import jpeg_bytes, model_payload, settings


class FakeAnalyzer:
    def __init__(self, payload=None, error=None):
        self.payload = payload if payload is not None else model_payload()
        self.error = error
        self.calls = 0
        self.last_bytes = b""

    async def analyze(self, jpeg: bytes, request_id: str) -> dict:
        self.calls += 1
        self.last_bytes = jpeg
        if self.error:
            raise self.error
        return self.payload


def client_for(analyzer=None, **setting_overrides) -> TestClient:
    application = create_app(settings(**setting_overrides), analyzer or FakeAnalyzer())
    return TestClient(application)


def test_health_reports_configuration_without_secret():
    application = create_app(settings(api_key=None), FakeAnalyzer())
    response = TestClient(application).get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["gemini_configured"] is False
    assert body["image_storage"] == "none"
    assert "test-key" not in response.text


def test_scan_success_and_request_id_echo():
    analyzer = FakeAnalyzer()
    response = client_for(analyzer).post(
        "/scan",
        files={"image": ("scan.jpg", jpeg_bytes(), "image/jpeg")},
        headers={"X-Request-ID": "abc12345-scan"},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["request_id"] == "abc12345-scan"
    assert body["item_name"] == "plastic water bottle"
    assert body["catalog_material_id"] == "plastic"
    assert body["source"] == "gemini"
    assert analyzer.calls == 1
    assert body["special_catalog_id"] is None
    assert "campus disposal policy separately" in body["policy_note"]


def test_scan_resizes_before_analysis():
    analyzer = FakeAnalyzer()
    response = client_for(analyzer).post(
        "/scan",
        files={"image": ("big.jpg", jpeg_bytes(size=(2000, 1800)), "image/jpeg")},
    )
    assert response.status_code == 200
    with Image.open(io.BytesIO(analyzer.last_bytes)) as image:
        assert max(image.size) <= 1280
        assert image.format == "JPEG"


def test_rejects_empty_non_image_and_oversized_uploads():
    api = client_for()
    empty = api.post("/scan", files={"image": ("empty.jpg", b"", "image/jpeg")})
    assert empty.status_code == 400
    assert empty.json()["detail"]["code"] == "invalid_image"

    text = api.post("/scan", files={"image": ("notes.txt", b"not an image", "text/plain")})
    assert text.status_code == 400

    huge = api.post(
        "/scan",
        files={"image": ("huge.jpg", b"x" * 6_000_001, "image/jpeg")},
    )
    assert huge.status_code == 413
    assert huge.json()["detail"]["code"] == "image_too_large"


def test_missing_api_key(caplog):
    caplog.set_level(logging.INFO)
    application = create_app(settings(api_key=None), FakeAnalyzer())
    response = TestClient(application).post(
        "/scan",
        files={"image": ("scan.jpg", jpeg_bytes(), "image/jpeg")},
    )
    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "missing_api_key"
    assert "super-secret" not in caplog.text


def test_malformed_model_output():
    analyzer = FakeAnalyzer(payload={"item_name": "only one field"})
    # Incomplete objects are normalized rather than crashed, except non-objects.
    response = client_for(analyzer).post(
        "/scan",
        files={"image": ("scan.jpg", jpeg_bytes(), "image/jpeg")},
    )
    assert response.status_code == 200
    assert response.json()["identification_status"] in {
        "needs_clarification",
        "unknown",
        "identified",
        "unsupported",
        "multiple_objects",
    }

    broken = FakeAnalyzer(payload=["nope"])
    response = client_for(broken).post(
        "/scan",
        files={"image": ("scan.jpg", jpeg_bytes(), "image/jpeg")},
    )
    assert response.status_code == 502
    assert response.json()["detail"]["code"] == "malformed_model_output"


def test_upstream_timeout_and_rate_limit_codes():
    timeout = FakeAnalyzer(
        error=GeminiError("The analysis service timed out. Try again in a moment.", "timeout", 504)
    )
    response = client_for(timeout).post(
        "/scan",
        files={"image": ("scan.jpg", jpeg_bytes(), "image/jpeg")},
    )
    assert response.status_code == 504
    assert response.json()["detail"]["code"] == "timeout"

    limited = FakeAnalyzer(
        error=GeminiError("The analysis service is busy. Wait a moment and try again.", "rate_limited", 429)
    )
    response = client_for(limited).post(
        "/scan",
        files={"image": ("scan.jpg", jpeg_bytes(), "image/jpeg")},
    )
    assert response.status_code == 429
    assert response.json()["detail"]["code"] == "rate_limited"


def test_local_rate_limit_stops_before_extra_model_calls():
    analyzer = FakeAnalyzer()
    api = client_for(analyzer, rate_limit_count=2, rate_limit_window_seconds=60)
    for _ in range(2):
        ok = api.post("/scan", files={"image": ("scan.jpg", jpeg_bytes(), "image/jpeg")})
        assert ok.status_code == 200
    blocked = api.post("/scan", files={"image": ("scan.jpg", jpeg_bytes(), "image/jpeg")})
    assert blocked.status_code == 429
    assert blocked.json()["detail"]["code"] == "rate_limited"
    assert analyzer.calls == 2


def test_logs_do_not_include_image_bytes_or_api_key(caplog):
    caplog.set_level(logging.INFO)
    secret = "super-secret-key-xyz"
    analyzer = FakeAnalyzer()
    application = create_app(settings(api_key=secret), analyzer)
    response = TestClient(application).post(
        "/scan",
        files={"image": ("scan.jpg", jpeg_bytes(), "image/jpeg")},
    )
    assert response.status_code == 200
    assert secret not in caplog.text
    assert "JFIF" not in caplog.text
    assert analyzer.last_bytes not in caplog.text.encode("utf-8", errors="ignore")


def test_existing_catalog_photo_uses_multipart_and_mock_gemini():
    root = Path(__file__).resolve().parents[2]
    photo = root / "UR Recycling/Assets.xcassets/glass-bottles.imageset/glass-bottles.jpg"
    analyzer = FakeAnalyzer(payload=model_payload(
        item_name="glass bottle", primary_material="glass", catalog_material_id="glass",
    ))
    with photo.open("rb") as image:
        response = client_for(analyzer).post(
            "/scan", files={"image": ("bottle.jpg", image, "image/jpeg")},
        )
    assert response.status_code == 200
    assert response.json()["catalog_material_id"] == "glass"
    assert analyzer.calls == 1


def test_missing_duplicate_and_malformed_multipart():
    api = client_for()
    expected_id = "test-request"
    headers = {"X-Request-ID": expected_id}
    missing = api.post("/scan", headers=headers)
    duplicate = api.post("/scan", headers=headers, files=[
        ("image", ("a.jpg", jpeg_bytes(), "image/jpeg")),
        ("image", ("b.jpg", jpeg_bytes(), "image/jpeg")),
    ])
    malformed = api.post("/scan", headers={**headers, "Content-Type": "multipart/form-data"}, content=b"x")
    for response, status in [(missing, 422), (duplicate, 422), (malformed, 400)]:
        assert response.status_code == status
        assert response.json()["detail"]["code"] == "invalid_upload"
        assert response.json()["detail"]["request_id"] == expected_id


@pytest.mark.parametrize("stall", [False, True])
def test_streamed_upload_limit_and_deadline(stall):
    analyzer = FakeAnalyzer()
    app = create_app(settings(max_upload_bytes=1024, upload_timeout_seconds=0.01), analyzer)

    async def chunks():
        yield b"first chunk"
        if stall:
            await asyncio.sleep(1)
        yield b"x" * (70 * 1024)

    async def scenario():
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as http:
            return await http.post("/scan", content=chunks())

    response = asyncio.run(scenario())
    assert response.status_code == (408 if stall else 413)
    assert response.json()["detail"]["code"] == ("upload_timeout" if stall else "image_too_large")
    assert analyzer.calls == 0


def test_image_format_dimensions_orientation_and_metadata():
    analyzer = FakeAnalyzer()
    api = client_for(analyzer)
    buffer = io.BytesIO()
    Image.new("1", (6000, 5000)).save(buffer, format="PNG")
    too_many_pixels = api.post("/scan", files={"image": ("large.png", buffer.getvalue(), "image/png")})
    assert too_many_pixels.status_code == 413

    buffer = io.BytesIO()
    Image.new("RGB", (20, 10)).save(buffer, format="GIF")
    bad_format = api.post("/scan", files={"image": ("fake.jpg", buffer.getvalue(), "image/jpeg")})
    assert bad_format.status_code == 400
    assert analyzer.calls == 0

    buffer = io.BytesIO()
    exif = Image.Exif()
    exif[274] = 6
    exif[315] = "private metadata"
    Image.new("RGB", (30, 50)).save(buffer, format="JPEG", exif=exif)
    rotated = api.post("/scan", files={"image": ("rotated.jpg", buffer.getvalue(), "image/jpeg")})
    assert rotated.status_code == 200
    with Image.open(io.BytesIO(analyzer.last_bytes)) as prepared:
        assert prepared.size == (50, 30)
        assert not prepared.getexif()


@pytest.mark.parametrize("format", ["PNG", "WEBP"])
def test_still_images_are_converted_to_jpeg(format):
    analyzer = FakeAnalyzer()
    buffer = io.BytesIO()
    Image.new("RGBA", (24, 24), (0, 0, 0, 0)).save(buffer, format=format)
    response = client_for(analyzer).post(
        "/scan", files={"image": (f"scan.{format.lower()}", buffer.getvalue(), f"image/{format.lower()}")},
    )
    assert response.status_code == 200
    with Image.open(io.BytesIO(analyzer.last_bytes)) as jpeg:
        assert jpeg.format == "JPEG"
        assert jpeg.getpixel((0, 0)) == (255, 255, 255)


def test_animated_png_is_rejected():
    analyzer = FakeAnalyzer()
    buffer = io.BytesIO()
    Image.new("RGB", (24, 24), "blue").save(
        buffer, format="PNG", save_all=True, append_images=[Image.new("RGB", (24, 24), "red")],
    )
    response = client_for(analyzer).post(
        "/scan", files={"image": ("animated.png", buffer.getvalue(), "image/png")},
    )
    assert response.status_code == 400
    assert analyzer.calls == 0


def test_declared_body_limit_rejects_before_read():
    api = client_for(max_upload_bytes=1024)
    response = api.post("/scan", headers={"Content-Length": "999999"}, content=b"")
    assert response.status_code == 413
    assert response.json()["detail"]["code"] == "image_too_large"
