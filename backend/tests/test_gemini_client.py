import asyncio
import json

import httpx
import pytest

from app.gemini import GeminiError, GeminiRESTClient, extract_json_object
from app.settings import DEFAULT_MODEL, Settings
from tests.conftest import jpeg_bytes, model_payload, settings


def test_extract_json_object_strips_fences():
    raw = """```json
    {"item_name": "glass bottle"}
    ```"""
    assert extract_json_object(raw)["item_name"] == "glass bottle"


def test_rest_client_parses_success_and_retries_rate_limit(monkeypatch):
    calls = {"count": 0}

    def handler(request: httpx.Request) -> httpx.Response:
        calls["count"] += 1
        assert request.headers["x-goog-api-key"] == "test-key"
        body = json.loads(request.content)
        assert request.url.path.endswith(f"/{DEFAULT_MODEL}:generateContent")
        assert not request.url.query
        assert body["contents"][0]["parts"][0]["inline_data"]["mime_type"] == "image/jpeg"
        config = body["generationConfig"]
        assert config["responseMimeType"] == "application/json"
        assert config["responseJsonSchema"]["type"] == "object"
        assert config["thinkingConfig"] == {"thinkingLevel": "MINIMAL"}
        assert b"test-key" not in request.content
        if calls["count"] == 1:
            return httpx.Response(429, json={"error": {"message": "busy"}})
        return httpx.Response(
            200,
            json={
                "candidates": [
                    {"content": {"parts": [{"text": json.dumps(model_payload())}]}}
                ]
            },
        )

    async def no_sleep(_: float) -> None:
        return None

    monkeypatch.setattr("app.gemini._sleep", no_sleep)

    async def scenario():
        transport = httpx.MockTransport(handler)
        async with httpx.AsyncClient(transport=transport) as http:
            client = GeminiRESTClient(settings(), http=http)
            return await client.analyze(jpeg_bytes(), "req-1234-abcd")

    payload = asyncio.run(scenario())
    assert payload["item_name"] == "plastic water bottle"
    assert calls["count"] == 2


def test_unknown_model_does_not_echo_api_key():
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(404, json={"error": {"message": "not found"}})

    secret = "super-secret-key-xyz"

    async def scenario():
        transport = httpx.MockTransport(handler)
        async with httpx.AsyncClient(transport=transport) as http:
            client = GeminiRESTClient(
                settings(api_key=secret, model="gemini-does-not-exist"),
                http=http,
            )
            await client.analyze(jpeg_bytes(), "req-1234-abcd")

    with pytest.raises(Exception) as caught:
        asyncio.run(scenario())
    assert secret not in str(caught.value)
    assert caught.value.code == "unknown_model"


def test_malformed_upstream_json():
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={"candidates": [{"content": {"parts": [{"text": "not-json"}]}}]},
        )

    async def scenario():
        transport = httpx.MockTransport(handler)
        async with httpx.AsyncClient(transport=transport) as http:
            client = GeminiRESTClient(settings(), http=http)
            await client.analyze(jpeg_bytes(), "req-1234-abcd")

    with pytest.raises(Exception) as caught:
        asyncio.run(scenario())
    assert caught.value.code == "malformed_model_output"


@pytest.mark.parametrize(("status", "body", "code"), [
    (200, [], "malformed_model_output"),
    (200, {"candidates": [None]}, "malformed_model_output"),
    (200, {"candidates": [{"content": {"parts": {}}}]}, "malformed_model_output"),
    (200, {"candidates": [{"finishReason": "MAX_TOKENS"}]}, "incomplete_response"),
    (200, {"candidates": [{"finishReason": "SAFETY"}]}, "blocked"),
    (200, {"promptFeedback": {"blockReason": "SAFETY"}}, "blocked"),
    (200, {"candidates": []}, "empty_response"),
    (400, {"error": {"details": [{"reason": "API_KEY_INVALID"}]}}, "invalid_api_key"),
    (429, {"error": {"message": "private upstream details"}}, "rate_limited"),
    (503, {"error": {"message": "private upstream details"}}, "upstream_unavailable"),
])
def test_upstream_errors_are_mapped_without_echoing_payload(status, body, code):
    def handler(request):
        return httpx.Response(status, json=body, headers={"Retry-After": "60"})

    async def scenario():
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as http:
            return await GeminiRESTClient(settings(), http=http).analyze(jpeg_bytes(), "req-1234-abcd")

    with pytest.raises(GeminiError) as caught:
        asyncio.run(scenario())
    assert caught.value.code == code
    assert "private upstream details" not in str(caught.value)


def test_thought_parts_are_ignored_and_text_is_joined():
    serialized = json.dumps(model_payload())
    parts = [{"thought": True, "text": "reasoning"}, {"text": serialized[:17]}, {"text": serialized[17:]}]

    async def scenario():
        def handler(request):
            return httpx.Response(200, json={
                "candidates": [{"finishReason": "STOP", "content": {"parts": parts}}],
            })

        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as http:
            return await GeminiRESTClient(settings(), http=http).analyze(jpeg_bytes(), "req-1234-abcd")

    assert asyncio.run(scenario()) == model_payload()


def test_total_timeout_includes_retry_backoff():
    calls = 0

    async def handler(request):
        nonlocal calls
        calls += 1
        return httpx.Response(503)

    async def scenario():
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as http:
            client = GeminiRESTClient(settings(timeout_seconds=0.03), http=http)
            return await client.analyze(jpeg_bytes(), "req-1234-abcd")

    with pytest.raises(GeminiError) as caught:
        asyncio.run(scenario())
    assert caught.value.status_code == 504
    assert caught.value.code == "timeout"
    assert calls == 1


def test_environment_cannot_redirect_api_key(monkeypatch):
    monkeypatch.setenv("GEMINI_API_BASE", "https://example.invalid")
    monkeypatch.setenv("GEMINI_API_KEY", "private-test-key")
    monkeypatch.setenv("GEMINI_MODEL", "gemini-configured")
    configured = Settings.from_env()
    assert configured.api_base == "https://generativelanguage.googleapis.com/v1beta"
    assert configured.model == "gemini-configured"
    assert "private-test-key" not in repr(configured)


@pytest.mark.parametrize(("pasted", "expected"), [
    ('\ufeff \u200b" fake-auth-key "\u2060\r\n', b"fake-auth-key"),
    ("different credential format/+=", b"different credential format/+="),
    ("fictitious-\u00e9", "fictitious-\u00e9".encode("utf-8")),
])
def test_transmits_opaque_credential_and_lets_google_reject_it(monkeypatch, tmp_path, pasted, expected):
    monkeypatch.setattr("app.settings.ENV_PATH", tmp_path / ".env")
    monkeypatch.setenv("GEMINI_API_KEY", pasted)
    calls = 0

    def handler(request):
        nonlocal calls
        calls += 1
        assert (b"x-goog-api-key", expected) in request.headers.raw
        assert not request.url.query
        return httpx.Response(400, json={
            "error": {"message": "private upstream details", "details": [{"reason": "API_KEY_INVALID"}]},
        })

    async def scenario():
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as http:
            return await GeminiRESTClient(Settings.from_env(), http=http).analyze(jpeg_bytes(), "req-1234-abcd")

    with pytest.raises(GeminiError) as caught:
        asyncio.run(scenario())
    assert calls == 1
    assert caught.value.status_code == 502
    assert caught.value.code == "invalid_api_key"
    assert "private upstream details" not in str(caught.value)


@pytest.mark.parametrize("invalid", ["fake\r\nX-Injected: yes", "fake\x00secret", "fake\x7fsecret"])
def test_rejects_unsafe_http_header_without_sending_or_echoing_key(invalid):
    def handler(request):
        pytest.fail("Unsafe credential must not reach the transport")

    async def scenario():
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as http:
            return await GeminiRESTClient(settings(api_key=invalid), http=http).analyze(jpeg_bytes(), "req-1234-abcd")

    with pytest.raises(GeminiError) as caught:
        asyncio.run(scenario())
    assert caught.value.status_code == 503
    assert caught.value.code == "invalid_api_key_header"
    assert invalid not in str(caught.value)


def test_process_environment_takes_precedence_and_dotenv_reload_has_no_side_effects(monkeypatch, tmp_path):
    import os

    dotenv = tmp_path / ".env"
    dotenv.write_text('GEMINI_API_KEY="file-test-key"\nGEMINI_MODEL="file-test-model"\n', encoding="utf-8-sig")
    monkeypatch.setattr("app.settings.ENV_PATH", dotenv)
    monkeypatch.setenv("GEMINI_API_KEY", "session-test-key")
    monkeypatch.setenv("GEMINI_MODEL", "session-test-model")
    configured = Settings.from_env()
    assert configured.api_key == "session-test-key"
    assert configured.model == "session-test-model"

    monkeypatch.setenv("GEMINI_API_KEY", "")
    assert Settings.from_env().api_key is None
    monkeypatch.delenv("GEMINI_API_KEY")
    monkeypatch.delenv("GEMINI_MODEL")
    loaded = Settings.from_env()
    assert loaded.api_key == "file-test-key"
    assert loaded.model == "file-test-model"
    assert "GEMINI_API_KEY" not in os.environ
    assert "GEMINI_MODEL" not in os.environ

    dotenv.write_text("GEMINI_API_KEY=new-file-test-key\n", encoding="utf-8")
    assert Settings.from_env().api_key == "new-file-test-key"
