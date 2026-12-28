# pyrefly: ignore [missing-import]
from pydantic import BaseModel


class HealthResponse(BaseModel):
    """Response contract for GET /api/health."""

    status: str
    application: str
