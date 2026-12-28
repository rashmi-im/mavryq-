"""
In-memory sliding-window rate limiter & brute-force protection middleware.
Tracks request timestamps per client IP / email key to prevent brute-force
attacks on sensitive endpoints (Login, OTP, Password Reset).
"""
from __future__ import annotations

from collections import defaultdict
from datetime import datetime, timezone
import time
from typing import Callable

from fastapi import HTTPException, Request, Response, status
from starlette.middleware.base import BaseHTTPMiddleware


class InMemoryRateLimiter:
    """Sliding-window rate limiter."""

    def __init__(self):
        # key -> list of timestamp floats
        self._requests: dict[str, list[float]] = defaultdict(list)
        # key -> lockout timestamp until
        self._lockouts: dict[str, float] = {}
        # key -> failed attempt count
        self._failed_attempts: dict[str, int] = defaultdict(int)

    def is_rate_limited(self, key: str, max_requests: int, window_seconds: int) -> tuple[bool, int]:
        """
        Returns (is_limited, retry_after_seconds).
        """
        now = time.time()

        # Check if currently locked out
        if key in self._lockouts:
            if now < self._lockouts[key]:
                return True, int(self._lockouts[key] - now) + 1
            else:
                del self._lockouts[key]

        # Clean old timestamps outside the window
        cutoff = now - window_seconds
        self._requests[key] = [ts for ts in self._requests[key] if ts > cutoff]

        if len(self._requests[key]) >= max_requests:
            oldest_in_window = self._requests[key][0]
            retry_after = int(window_seconds - (now - oldest_in_window)) + 1
            return True, max(1, retry_after)

        self._requests[key].append(now)
        return False, 0

    def record_failed_login(self, email: str, max_failures: int = 5, lockout_seconds: int = 300) -> bool:
        """
        Records a failed login attempt. Returns True if account is now locked out.
        """
        self._failed_attempts[email] += 1
        if self._failed_attempts[email] >= max_failures:
            self._lockouts[email] = time.time() + lockout_seconds
            self._failed_attempts[email] = 0
            return True
        return False

    def reset_failed_login(self, email: str) -> None:
        """Resets failed login count upon successful login."""
        self._failed_attempts.pop(email, None)
        self._lockouts.pop(email, None)


limiter = InMemoryRateLimiter()


def get_client_ip(request: Request) -> str:
    """Extracts client IP from X-Forwarded-For or client host."""
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "127.0.0.1"


def check_rate_limit(
    key_prefix: str,
    max_requests: int = 5,
    window_seconds: int = 60,
) -> Callable:
    """FastAPI Dependency for rate limiting route endpoints."""

    def dependency(request: Request):
        ip = get_client_ip(request)
        rate_key = f"{key_prefix}:{ip}"
        is_limited, retry_after = limiter.is_rate_limited(rate_key, max_requests, window_seconds)
        if is_limited:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Too many requests. Please wait {retry_after} seconds before trying again.",
                headers={"Retry-After": str(retry_after)},
            )

    return dependency
