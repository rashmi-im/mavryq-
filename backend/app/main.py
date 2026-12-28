import asyncio
from contextlib import asynccontextmanager
import logging

from pathlib import Path

# pyrefly: ignore [missing-import]
from fastapi import FastAPI
# pyrefly: ignore [missing-import]
from fastapi.middleware.cors import CORSMiddleware
# pyrefly: ignore [missing-import]
from fastapi.staticfiles import StaticFiles

from app.api import auth, daily_updates, health, manager, notifications, tasks, upload
from app.core.config import settings
from app.core.security_headers import SecurityHeadersMiddleware
from app.database import SessionLocal
from app.services.reminder_service import run_batch_deadline_reminders

logger = logging.getLogger("app.scheduler")


async def background_deadline_scheduler():
    """
    Automated background worker that runs periodically to check task deadlines
    (2 days left, 1 day left, due today, or overdue) and dispatches notifications & emails.
    """
    # Small initial delay to let server boot
    await asyncio.sleep(5)
    while True:
        try:
            db = SessionLocal()
            result = run_batch_deadline_reminders(db)
            db.close()
            if result.get("reminders_sent", 0) > 0:
                print(f"⏰ [AUTO DEADLINE SCHEDULER] Sent {result['reminders_sent']} automated reminders.")
        except Exception as exc:
            logger.error("Error in background deadline scheduler: %s", exc)
        # Check every 15 minutes
        await asyncio.sleep(900)
def run_db_migrations():
    try:
        # pyrefly: ignore [missing-import]
        from alembic.config import Config
        from alembic import command
        alembic_cfg = Config("alembic.ini")
        command.upgrade(alembic_cfg, "head")
        print("✅ [MIGRATIONS] Database migrations applied successfully.")
    except Exception as exc:
        print(f"⚠️ [MIGRATIONS WARNING] {exc}")


@asynccontextmanager
async def lifespan(app: FastAPI):
    run_db_migrations()
    scheduler_task = asyncio.create_task(background_deadline_scheduler())
    yield
    scheduler_task.cancel()

app = FastAPI(
    title=settings.app_name,
    description="Internal employee task management platform — API.",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def global_exception_handler(request, exc: Exception):
    import traceback
    tb = traceback.format_exc()
    logger.error("Global exception on %s %s: %s\n%s", request.method, request.url.path, exc, tb)
    # pyrefly: ignore [missing-import]
    from fastapi.responses import JSONResponse
    detail = (
        f"{type(exc).__name__}: {str(exc)}"
        if settings.environment == "development"
        else "Internal server error"
    )
    origin = request.headers.get("origin")
    headers = {}
    if origin and origin in settings.cors_origins_list:
        headers = {
            "Access-Control-Allow-Origin": origin,
            "Access-Control-Allow-Credentials": "true",
        }
    return JSONResponse(
        status_code=500,
        content={"detail": detail, "path": request.url.path},
        headers=headers,
    )

# Mount local uploads directory for direct image/attachment serving
uploads_dir = Path(__file__).resolve().parent.parent / "uploads"
uploads_dir.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(uploads_dir)), name="uploads")

app.include_router(health.router, prefix=settings.api_v1_prefix)
app.include_router(auth.router, prefix=settings.api_v1_prefix)
app.include_router(tasks.router, prefix=settings.api_v1_prefix)
app.include_router(daily_updates.router, prefix=settings.api_v1_prefix)
app.include_router(manager.router, prefix=settings.api_v1_prefix)
app.include_router(notifications.router, prefix=settings.api_v1_prefix)
app.include_router(upload.router, prefix=settings.api_v1_prefix)




@app.get("/")
def root() -> dict[str, str]:
    """Root endpoint — points people to the health check and API docs."""
    return {
        "application": settings.app_name,
        "status": "running",
        "docs": "/docs",
        "health_check": f"{settings.api_v1_prefix}/health",
    }
