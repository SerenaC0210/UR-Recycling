"""Runtime settings. Secrets come from the environment or backend/.env, never from source."""

from __future__ import annotations

import os
import re
from dataclasses import dataclass, field
from pathlib import Path

DEFAULT_MODEL = "gemini-3.5-flash-lite"
DEFAULT_API_BASE = "https://generativelanguage.googleapis.com/v1beta"
ENV_PATH = Path(__file__).resolve().parent.parent / ".env"


# Whitespace and common invisible clipboard markers around a pasted value.
_CLIPBOARD_EDGES = re.compile(r"^[\s\ufeff\u200b\u200e\u200f\u2060]+|[\s\ufeff\u200b\u200e\u200f\u2060]+$")


def _unquote(value: str) -> str:
    if len(value) >= 2 and value[0] == value[-1] and value[0] in {"'", '"'}:
        return value[1:-1]
    return value


def _normalize_api_key(value: str) -> str | None:
    value = _unquote(_CLIPBOARD_EDGES.sub("", value))
    return _CLIPBOARD_EDGES.sub("", value) or None


def _read_dotenv_file(path: Path) -> dict[str, str]:
    """Read scanner settings without changing the process environment."""

    values: dict[str, str] = {}
    if not path.is_file():
        return values
    for raw_line in path.read_text(encoding="utf-8-sig").split("\n"):
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        if key in {"GEMINI_API_KEY", "GEMINI_MODEL"}:
            values.setdefault(key, value.strip())
    return values


@dataclass(frozen=True)
class Settings:
    api_key: str | None = field(repr=False)
    model: str
    api_base: str
    max_upload_bytes: int = 6_000_000
    timeout_seconds: float = 25.0
    upload_timeout_seconds: float = 15.0
    rate_limit_count: int = 15
    rate_limit_window_seconds: float = 60.0

    def __post_init__(self) -> None:
        if self.api_key is not None:
            object.__setattr__(self, "api_key", _normalize_api_key(self.api_key))

    @classmethod
    def from_env(cls) -> "Settings":
        file_settings = _read_dotenv_file(ENV_PATH)
        key = os.environ.get("GEMINI_API_KEY", file_settings.get("GEMINI_API_KEY"))
        model = os.environ.get("GEMINI_MODEL", file_settings.get("GEMINI_MODEL", DEFAULT_MODEL))
        return cls(
            api_key=key,
            model=_unquote(model.strip()).strip() or DEFAULT_MODEL,
            api_base=DEFAULT_API_BASE,
        )
