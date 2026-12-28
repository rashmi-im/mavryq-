# pyrefly: ignore [missing-import]
from fastapi import APIRouter, Depends
# pyrefly: ignore [missing-import]
from sqlalchemy import text
# pyrefly: ignore [missing-import]
from sqlalchemy.orm import Session

from app.api.deps import require_manager
from app.core.config import settings
from app.database import get_db
from app.models.user import User
from app.schemas.health import HealthResponse

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse)
def get_health() -> HealthResponse:
    """
    Simple liveness check.
    """
    return HealthResponse(status="ok", application=settings.app_name)


@router.get("/health/db")
def get_db_health(db: Session = Depends(get_db)) -> dict:
    """
    Diagnostics check that verifies active DB connection and lists table counts.
    """
    try:
        user_count = db.execute(text("SELECT COUNT(*) FROM users")).scalar()
        role_count = db.execute(text("SELECT COUNT(*) FROM roles")).scalar()
        return {
            "status": "connected",
            "users": user_count,
            "roles": role_count,
            "database": "ok",
        }
    except Exception as exc:
        if settings.environment == "development":
            return {"status": "error", "error": str(exc), "type": type(exc).__name__}
        return {"status": "error", "error": "Database connection failed"}


@router.get("/health/users-list")
def list_live_users(
    _manager: User = Depends(require_manager),
    db: Session = Depends(get_db),
) -> dict:
    users = db.query(User).all()
    return {
        "users": [
            {"id": u.id, "name": u.full_name, "email": u.email, "role": u.role.name if u.role else None}
            for u in users
        ]
    }


@router.get("/health/email-test")
def test_email_delivery(
    email: str = "rashmi@example.com",
    _manager: User = Depends(require_manager),
) -> dict:
    from app.services.email import send_task_assigned_email
    try:
        success = send_task_assigned_email(
            to_email=email,
            recipient_name="Diagnostic Test User",
            task_title="Live Render Email Test",
            task_description="Testing live email dispatch from Render server.",
            due_date_str="09 Sep 2026",
            priority="high",
            manager_name="System Admin",
        )
        return {
            "requested_email": email,
            "success": success,
            "smtp_host": settings.smtp_host,
            "smtp_username": settings.smtp_username,
            "emails_from": settings.emails_from_email,
        }
    except Exception as exc:
        return {
            "requested_email": email,
            "success": False,
            "error": str(exc),
            "type": type(exc).__name__,
        }


@router.get("/health/test-daily-log-email")
def test_daily_log_email_delivery(
    email: str = "mandalrashmi647@gmail.com",
    _manager: User = Depends(require_manager),
) -> dict:
    from app.services.email import send_daily_update_submitted_email
    try:
        success = send_daily_update_submitted_email(
            to_email=email,
            manager_name="Test Manager",
            employee_name="Rashmi Mandal",
            log_date_str="07 Sept 2026",
            work_description="Completed daily project tasks and updated workspace endpoints.",
            task_title="Create a task",
            has_attachment=True,
        )
        return {
            "requested_email": email,
            "success": success,
            "emails_from": settings.emails_from_email,
        }
    except Exception as exc:
        return {
            "requested_email": email,
            "success": False,
            "error": str(exc),
            "type": type(exc).__name__,
        }


@router.get("/health/test-approval-email")
def test_approval_email_delivery(
    email: str = "mandalrashmi647@gmail.com",
    status: str = "approved",
    _manager: User = Depends(require_manager),
) -> dict:
    from app.services.email import send_daily_update_reviewed_email
    try:
        success = send_daily_update_reviewed_email(
            to_email=email,
            recipient_name="Rashmi Mandal",
            log_date_str="07 Sept 2026",
            status=status,
            manager_name="Adheer (CEO)",
            manager_feedback="Great work on today's tasks! Approved.",
        )
        return {
            "requested_email": email,
            "status": status,
            "success": success,
            "emails_from": settings.emails_from_email,
        }
    except Exception as exc:
        return {
            "requested_email": email,
            "success": False,
            "error": str(exc),
            "type": type(exc).__name__,
        }


