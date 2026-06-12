import time
import asyncio
from typing import Optional
from collections import defaultdict
from fastapi import Request, HTTPException, status
from app.core.config import settings


class SlidingWindowRateLimiter:
    def __init__(self):
        self._windows: dict[str, list[float]] = defaultdict(list)
        self._lock = asyncio.Lock()

    async def check_rate_limit(
        self,
        key: str,
        max_requests: int,
        window_seconds: int = 60,
        raise_on_limit: bool = True,
    ) -> bool:
        now = time.time()
        cutoff = now - window_seconds

        async with self._lock:
            window = self._windows[key]
            window[:] = [t for t in window if t > cutoff]
            if len(window) >= max_requests:
                if raise_on_limit:
                    retry_after = int(window[0] + window_seconds - now)
                    raise HTTPException(
                        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                        detail=f"Rate limit exceeded. Try again in {retry_after} seconds.",
                        headers={"Retry-After": str(retry_after)},
                    )
                return False
            window.append(now)
            return True

    async def get_remaining(self, key: str, max_requests: int, window_seconds: int = 60) -> int:
        now = time.time()
        cutoff = now - window_seconds
        async with self._lock:
            window = self._windows.get(key, [])
            window[:] = [t for t in window if t > cutoff]
            return max(0, max_requests - len(window))


rate_limiter = SlidingWindowRateLimiter()


async def auth_rate_limit(request: Request):
    client_ip = request.client.host if request.client else "unknown"
    key = f"auth:{client_ip}"
    await rate_limiter.check_rate_limit(key, settings.RATE_LIMIT_AUTH_MAX, settings.RATE_LIMIT_AUTH_WINDOW)


async def general_rate_limit(request: Request):
    client_ip = request.client.host if request.client else "unknown"
    key = f"general:{client_ip}"
    await rate_limiter.check_rate_limit(key, settings.RATE_LIMIT_GENERAL_MAX, settings.RATE_LIMIT_GENERAL_WINDOW)


async def upload_rate_limit(request: Request):
    client_ip = request.client.host if request.client else "unknown"
    key = f"upload:{client_ip}"
    await rate_limiter.check_rate_limit(key, settings.RATE_LIMIT_UPLOAD_MAX, settings.RATE_LIMIT_UPLOAD_WINDOW)
