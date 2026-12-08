"""Framework-independent recognition API for UR Recycling."""

from __future__ import annotations

import asyncio
import logging
import re
import uuid

from fastapi import FastAPI, File, Header, HTTPException, Request, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.exception_handlers import http_exception_handler, request_validation_exception_handler
from fastapi.exceptions import RequestValidationError
from starlette.datastructures import Headers
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.gemini import Analyzer, GeminiError, GeminiRESTClient
from app.imaging import ImageRejected, prepare_jpeg
from app.limiter import SlidingWindowLimiter
from app.schema import ErrorDetail, ScanResponse, normalize_model_output
from app.settings import Settings

logger = logging.getLogger("ur_recycling.scan")

_REQUEST_ID = re.compile(r"^[A-Za-z0-9-]{8,64}$")


def clean_request_id(value: str | None) -> str:
    if value and _REQUEST_ID.fullmatch(value.strip()):
        return value.strip()
    return str(uuid.uuid4())


class ScanUploadLimit:
    """Bound scan bodies before FastAPI's multipart parser reads them."""

    def __init__(self, app: ASGIApp, max_bytes: int, timeout_seconds: float) -> None:
        self.app = app
        self.max_bytes = max_bytes
        self.timeout_seconds = timeout_seconds

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http" or scope["method"] != "POST" or scope["path"] not in {"/scan", "/scan/"}:
            await self.app(scope, receive, send)
            return

        headers = Headers(scope=scope)
        request_id = clean_request_id(headers.get("x-request-id"))
        scope.setdefault("state", {})["scan_request_id"] = request_id

        async def reject(status: int, message: str, code: str) -> None:
            response = _http_error(status, message, code, request_id)
            await JSONResponse({"detail": response.detail}, status_code=status)(scope, receive, send)

        length = headers.get("content-length")
        body = bytearray()
        try:
            if length is not None and (not length.isascii() or not length.isdecimal() or len(length) > 18):
                await reject(400, "The upload has an invalid Content-Length.", "invalid_upload")
                return
            if length is not None and int(length) > self.max_bytes:
                await reject(413, "The scan upload is too large.", "image_too_large")
                return
            async with asyncio.timeout(self.timeout_seconds):
                while True:
                    message = await receive()
                    if message["type"] == "http.disconnect":
                        return
                    chunk = message.get("body", b"")
                    if len(body) + len(chunk) > self.max_bytes:
                        await reject(413, "The scan upload is too large.", "image_too_large")
                        return
                    body.extend(chunk)
                    if not message.get("more_body", False):
                        break
        except TimeoutError:
            await reject(408, "The image upload timed out.", "upload_timeout")
            return

        pending = True

        async def replay() -> Message:
            nonlocal pending
            if pending:
                pending = False
                data = bytes(body)
                body.clear()
                return {"type": "http.request", "body": data, "more_body": False}
            return await receive()

        await self.app(scope, replay, send)


def create_app(
    settings: Settings | None = None,
    analyzer: Analyzer | None = None,
) -> FastAPI:
    resolved = settings or Settings.from_env()
    app = FastAPI(title="UR Recycling Scanner", version="1.0.0")
    app.state.settings = resolved
    app.state.analyzer = analyzer or GeminiRESTClient(resolved)
    app.add_middleware(
        ScanUploadLimit,
        max_bytes=resolved.max_upload_bytes + 64 * 1024,
        timeout_seconds=resolved.upload_timeout_seconds,
    )

    @app.exception_handler(RequestValidationError)
    async def invalid_scan(request: Request, exc: RequestValidationError):
        if hasattr(request.state, "scan_request_id"):
            error = _http_error(
                422, "Send a multipart file named image.", "invalid_upload", request.state.scan_request_id
            )
            return await http_exception_handler(request, error)
        return await request_validation_exception_handler(request, exc)

    @app.exception_handler(StarletteHTTPException)
    async def malformed_upload(request: Request, exc: StarletteHTTPException):
        if exc.status_code == 400 and isinstance(exc.detail, str) and hasattr(request.state, "scan_request_id"):
            exc = _http_error(
                400, "The multipart upload could not be read.", "invalid_upload", request.state.scan_request_id
            )
        return await http_exception_handler(request, exc)

    @app.get("/health")
    def health() -> dict[str, object]:
        return {
            "status": "ok",
            "gemini_configured": bool(resolved.api_key),
            "model": resolved.model,
            "image_storage": "none",
        }

    @app.post("/scan", response_model=ScanResponse)
    async def scan(
        request: Request,
        image: UploadFile = File(...),
        x_request_id: str | None = Header(default=None),
    ) -> ScanResponse:
        request_id = getattr(request.state, "scan_request_id", None) or clean_request_id(x_request_id)
        form = await request.form()
        if len(form.multi_items()) != 1:
            raise _http_error(422, "Send exactly one image file.", "invalid_upload", request_id)
        if not resolved.api_key:
            raise _http_error(
                503,
                "The scan server has no Gemini API key.",
                "missing_api_key",
                request_id,
            )
        if not resolved.model:
            raise _http_error(
                503,
                "The scan server has no Gemini model configured.",
                "missing_model",
                request_id,
            )

        raw = await image.read(resolved.max_upload_bytes + 1)
        await image.close()
        try:
            prepared = await run_in_threadpool(prepare_jpeg, raw, resolved.max_upload_bytes)
        except ImageRejected as exc:
            status = 413 if exc.code == "image_too_large" else 400
            raise _http_error(status, exc.message, exc.code, request_id) from exc

        limiter = request.app.state.limiter
        if not limiter.allow():
            raise _http_error(
                429,
                "The scan server is limiting requests to protect the free API quota. Wait and try again.",
                "rate_limited",
                request_id,
            )

        try:
            model_payload = await request.app.state.analyzer.analyze(prepared, request_id)
            result = normalize_model_output(model_payload, request_id)
        except GeminiError as exc:
            logger.info(
                "scan_failed request_id=%s code=%s",
                request_id,
                exc.code,
            )
            raise _http_error(exc.status_code, exc.message, exc.code, request_id) from exc
        except ValueError as exc:
            logger.info("scan_failed request_id=%s code=malformed_model_output", request_id)
            raise _http_error(
                502,
                "The analysis service returned a result the app could not use.",
                "malformed_model_output",
                request_id,
            ) from exc

        logger.info(
            "scan_complete request_id=%s status=%s bytes=%s",
            request_id,
            result.identification_status,
            len(prepared),
        )
        return result

    app.state.limiter = SlidingWindowLimiter(
        resolved.rate_limit_count,
        resolved.rate_limit_window_seconds,
    )
    return app


def _http_error(status: int, message: str, code: str, request_id: str) -> HTTPException:
    detail = ErrorDetail(error=message, code=code, request_id=request_id)
    return HTTPException(status_code=status, detail=detail.model_dump())


app = create_app()
