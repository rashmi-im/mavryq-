from logging.config import fileConfig

from alembic import context
# pyrefly: ignore [missing-import]
from sqlalchemy import engine_from_config, pool

# Make sure `app` is importable when Alembic is run from the backend/ directory.
from app.core.config import settings
from app.database import Base
import app.models  # noqa: F401  (registers all models on Base.metadata)

# Alembic Config object, gives access to values in alembic.ini.
config = context.config

# Override the ini file's (unset) URL with the real one from app settings,
# so DATABASE_URL from the environment is the single source of truth.
alembic_db_url = settings.database_url
if alembic_db_url.startswith("postgres://"):
    alembic_db_url = alembic_db_url.replace("postgres://", "postgresql+psycopg2://", 1)
elif alembic_db_url.startswith("postgresql://") and not alembic_db_url.startswith("postgresql+"):
    alembic_db_url = alembic_db_url.replace("postgresql://", "postgresql+psycopg2://", 1)

config.set_main_option("sqlalchemy.url", alembic_db_url)

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# Used by --autogenerate to detect model changes.
target_metadata = Base.metadata


def run_migrations_offline() -> None:
    """Run migrations without a live DB connection (emits SQL to stdout)."""
    url = config.get_main_option("sqlalchemy.url")
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """Run migrations against a live DB connection — the normal path."""
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    with connectable.connect() as connection:
        context.configure(connection=connection, target_metadata=target_metadata)

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
