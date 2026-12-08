"""Small in-memory limit so a demo loop cannot burn the free Gemini quota."""

from __future__ import annotations

import time


class SlidingWindowLimiter:
    def __init__(self, max_calls: int, window_seconds: float) -> None:
        self.max_calls = max_calls
        self.window_seconds = window_seconds
        self._hits: list[float] = []

    def allow(self, now: float | None = None) -> bool:
        moment = time.monotonic() if now is None else now
        self._hits = [hit for hit in self._hits if moment - hit < self.window_seconds]
        if len(self._hits) >= self.max_calls:
            return False
        self._hits.append(moment)
        return True
