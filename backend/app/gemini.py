"""Gemini REST client.

The official Python SDK is intentionally not used so this service can stay on a
small dependency set under Python 3.14. Image bytes are sent in the request body
and are not written to a log or a file.
"""

from __future__ import annotations

import asyncio
import base64
import json
import re
from typing import Any, Protocol, get_args

import httpx

from app.prompts import ANALYSIS_PROMPT
from app.schema import CATALOG_MATERIAL_IDS, ContaminationStatus, IdentificationStatus
from app.settings import DEFAULT_MODEL, Settings

RESPONSE_PROPERTIES: dict[str, Any] = {
    "item_name": {"type": "string"},
    "primary_material": {"type": "string"},
    "additional_materials": {"type": "array", "items": {"type": "string"}, "maxItems": 4},
    "catalog_material_id": {"anyOf": [
        {"type": "string", "enum": list(CATALOG_MATERIAL_IDS)},
        {"type": "null"},
    ]},
    "identification_status": {"type": "string", "enum": list(get_args(IdentificationStatus))},
    "contamination_status": {"type": "string", "enum": list(get_args(ContaminationStatus))},
    "visible_observations": {"type": "array", "items": {"type": "string"}, "maxItems": 5},
    "requires_clarification": {"type": "boolean"},
    "follow_up_questions": {"type": "array", "items": {"type": "string"}, "maxItems": 4},
    "uncertainty_reason": {"type": ["string", "null"]},
}

RESPONSE_SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": RESPONSE_PROPERTIES,
    "required": list(RESPONSE_PROPERTIES),
    "additionalProperties": False,
}

_MODEL_PATTERN = re.compile(r"^[A-Za-z0-9._-]{3,80}$")


class GeminiError(Exception):
    def __init__(self, message: str, code: str, status_code: int) -> None:
        super().__init__(message)
        self.message = message
        self.code = code
        self.status_code = status_code


class Analyzer(Protocol):
    async def analyze(self, jpeg: bytes, request_id: str) -> dict[str, Any]:
        """Return the model's JSON object for one prepared JPEG."""


def extract_json_object(text: str) -> dict[str, Any]:
    cleaned = text.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    parsed = json.loads(cleaned)
    if not isinstance(parsed, dict):
        raise ValueError("Model JSON was not an object.")
    return parsed


class GeminiRESTClient:
    def __init__(self, settings: Settings, http: httpx.AsyncClient | None = None) -> None:
        self.settings = settings
        self._http = http
        self._owns_client = http is None

    async def analyze(self, jpeg: bytes, request_id: str) -> dict[str, Any]:
        api_key = self.settings.api_key
        if not api_key:
            raise GeminiError(
                "The scan server has no Gemini API key.",
                "missing_api_key",
                503,
            )
        # Google validates the opaque key. Reject only values unsafe for an HTTP header.
        try:
            key_header = api_key.encode("utf-8")
        except UnicodeEncodeError:
            raise _invalid_key_header() from None
        if any(byte < 32 or byte == 127 for byte in key_header):
            raise _invalid_key_header()
        if not _MODEL_PATTERN.fullmatch(self.settings.model):
            raise GeminiError(
                "GEMINI_MODEL is empty or contains unsupported characters. "
                "Set it to a current model ID from the Gemini model documentation.",
                "invalid_model",
                500,
            )

        generation_config = {
            "maxOutputTokens": 1536,
            "responseMimeType": "application/json",
            "responseJsonSchema": RESPONSE_SCHEMA,
        }
        if self.settings.model in {DEFAULT_MODEL, "gemini-3.1-flash-lite"}:
            generation_config["thinkingConfig"] = {"thinkingLevel": "MINIMAL"}

        body = {
            "systemInstruction": {"parts": [{"text": ANALYSIS_PROMPT}]},
            "contents": [
                {
                    "role": "user",
                    "parts": [
                        {
                            "inline_data": {
                                "mime_type": "image/jpeg",
                                "data": base64.b64encode(jpeg).decode("ascii"),
                            }
                        },
                    ],
                }
            ],
            "generationConfig": generation_config,
        }
        url = f"{self.settings.api_base}/models/{self.settings.model}:generateContent"
        headers = httpx.Headers({
            b"x-goog-api-key": key_header,
            b"content-type": b"application/json",
            b"x-request-id": request_id.encode("ascii"),
        })

        client = self._http or httpx.AsyncClient(
            timeout=httpx.Timeout(self.settings.timeout_seconds)
        )
        try:
            async with asyncio.timeout(self.settings.timeout_seconds):
                response = await self._post_with_retries(client, url, headers, body)
        except TimeoutError as exc:
            raise GeminiError("The analysis service timed out. Try again in a moment.", "timeout", 504) from exc
        finally:
            if self._owns_client:
                await client.aclose()

        return self._parse_response(response)

    async def _post_with_retries(
        self,
        client: httpx.AsyncClient,
        url: str,
        headers: httpx.Headers,
        body: dict[str, Any],
    ) -> httpx.Response:
        try:
            response = await client.post(url, headers=headers, json=body, follow_redirects=False)
            if response.status_code in {429, 500, 503} and "retry-after" not in response.headers:
                await _sleep(0.4)
                response = await client.post(url, headers=headers, json=body, follow_redirects=False)
            return response
        except httpx.TimeoutException as exc:
            raise GeminiError("The analysis service timed out. Try again in a moment.", "timeout", 504) from exc
        except httpx.HTTPError as exc:
            raise GeminiError(
                "The analysis service could not be reached.", "upstream_unavailable", 503
            ) from exc

    def _parse_response(self, response: httpx.Response) -> dict[str, Any]:
        if response.status_code in {401, 403} or (
            response.status_code == 400 and _invalid_key(response)
        ):
            raise GeminiError(
                "The Gemini API key was rejected. Check GEMINI_API_KEY.",
                "invalid_api_key",
                502,
            )
        if response.status_code == 404:
            raise GeminiError(
                f"The model '{self.settings.model}' was not found. "
                "Update GEMINI_MODEL to a current ID from "
                "https://ai.google.dev/gemini-api/docs/models.",
                "unknown_model",
                502,
            )
        if response.status_code == 429:
            raise GeminiError(
                "The analysis service is busy. Wait a moment and try again.",
                "rate_limited",
                429,
            )
        if response.status_code >= 500:
            raise GeminiError("The analysis service is temporarily unavailable.", "upstream_unavailable", 503)
        if not response.is_success:
            raise GeminiError(
                "The analysis service rejected the request.",
                "upstream_error",
                502,
            )

        try:
            payload = response.json()
            if not isinstance(payload, dict):
                raise ValueError("Expected a Gemini response object")
            feedback = payload.get("promptFeedback", {})
            if not isinstance(feedback, dict):
                raise ValueError("Invalid prompt feedback")
            if feedback.get("blockReason"):
                raise _blocked()
            candidates = payload.get("candidates", [])
            if not isinstance(candidates, list) or (candidates and not isinstance(candidates[0], dict)):
                raise ValueError("Invalid candidates")
            if not candidates:
                raise _empty_response()

            candidate = candidates[0]
            finish = candidate.get("finishReason")
            if finish in ("SAFETY", "IMAGE_SAFETY", "BLOCKLIST", "PROHIBITED_CONTENT", "RECITATION", "SPII"):
                raise _blocked()
            if finish not in (None, "STOP"):
                raise GeminiError("The analysis service did not finish its response.", "incomplete_response", 502)

            content = candidate.get("content", {})
            parts = content.get("parts", []) if isinstance(content, dict) else None
            if not isinstance(parts, list) or any(not isinstance(part, dict) for part in parts):
                raise ValueError("Invalid response parts")
            text = "".join(
                part["text"] for part in parts
                if not part.get("thought") and isinstance(part.get("text"), str)
            )
            if not text.strip():
                raise _empty_response()
            return extract_json_object(text)
        except (ValueError, RecursionError) as exc:
            raise GeminiError(
                "The analysis service returned a result the app could not use.",
                "malformed_model_output",
                502,
            ) from exc


def _invalid_key_header() -> GeminiError:
    return GeminiError(
        "The configured Gemini API key cannot be sent safely in an HTTP header. Copy the key again.",
        "invalid_api_key_header",
        503,
    )


def _invalid_key(response: httpx.Response) -> bool:
    try:
        details = response.json()["error"]["details"]
    except (ValueError, KeyError, TypeError):
        return False
    return isinstance(details, list) and any(
        isinstance(detail, dict) and detail.get("reason") in ("API_KEY_INVALID", "API_KEY_EXPIRED")
        for detail in details
    )


def _empty_response() -> GeminiError:
    return GeminiError("The analysis service returned no result.", "empty_response", 502)


def _blocked() -> GeminiError:
    return GeminiError("The image could not be analyzed. Try a photo of one ordinary item.", "blocked", 422)


async def _sleep(seconds: float) -> None:
    await asyncio.sleep(seconds)
