# pyrefly: ignore [parse-error]
"""
Middleware to inject standard OWASP / NIST HTTP Security Headers
on every API and static file response.
""" 
# pyrefly: ignore [missing-import]
from starlette.middleware.base import BaseHTTPMiddleware
# pyrefly: ignore [missing-import]
from starlette.requests import Request
# pyrefly: ignore [missing-import]
from starlette.responses import Response


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next) -> Response:
        response = await call_next(request)

        # Protect against MIME-type sniffing
        response.headers["X-Content-Type-Options"] = "nosniff"

        # Prevent clickjacking attacks
        response.headers["X-Frame-Options"] = "DENY"

        # Enable XSS protection filter in legacy browsers
        response.headers["X-XSS-Protection"] = "1; mode=block"

        # Force HTTPS / HSTS (1 year)
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"

        # Control referrer information passed to other origins
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"

        # Restrict sensitive browser features
        response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"

        return response