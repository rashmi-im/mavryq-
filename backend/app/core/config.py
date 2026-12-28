from pathlib import Path
# pyrefly: ignore [missing-import]
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent.parent
ENV_FILE = BACKEND_DIR / ".env"


class Settings(BaseSettings):
    """
    Central application configuration, populated from environment
    variables (or a local .env file — see backend/.env.example).

    Kept intentionally small for this milestone: only what the health-check
    endpoint and CORS setup actually need. Database, auth, and email settings
    are added in the milestones that introduce those features.
    """

    app_name: str = "MAVRYQ"
    environment: str = "development"
    api_v1_prefix: str = "/api"

    # Comma-separated in .env, parsed into a list below.
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173,https://nytarra-employee-frontend.onrender.com"
    frontend_url: str = "https://nytarra-employee-frontend.onrender.com"

    # Points at the Dockerized Postgres by default (see root docker-compose.yml).
    # Override in backend/.env for a different host/port/credentials.
    database_url: str = "postgresql+psycopg2://mavryq:mavryq@localhost:5432/mavryq_employee"

    # --- Auth (Milestone 3 prerequisite) ---
    # MUST be overridden via env in any non-local environment — this default
    # exists only so the app boots out of the box for local development.
    jwt_secret_key: str = "dev-only-insecure-secret-change-me"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 480  # 8 hours

    # --- SMTP / Email Settings ---
    smtp_host: str | None = None
    smtp_port: int = 587
    smtp_username: str | None = None
    smtp_password: str | None = None
    smtp_tls: bool = True
    emails_from_email: str | None = None
    emails_from_name: str = "MAVRYQ"
    resend_api_key: str | None = None
    brevo_api_key: str | None = None

    model_config = SettingsConfigDict(
        env_file=(str(ENV_FILE), ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )


    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]



settings = Settings()
