"""add avatar_url and phone_number columns to users table

Revision ID: 0011_add_avatar_and_phone
Revises: 0010_add_notif_updated_at
Create Date: 2026-09-08

"""
from typing import Sequence, Union

from alembic import op
# pyrefly: ignore [missing-import]
import sqlalchemy as sa

revision: str = "0011_add_avatar_and_phone"
down_revision: Union[str, None] = "0010_add_notif_updated_at"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    conn = op.get_bind()
    inspector = sa.inspect(conn)
    columns = [c["name"] for c in inspector.get_columns("users")]
    if "avatar_url" not in columns:
        op.add_column(
            "users",
            sa.Column("avatar_url", sa.String(512), nullable=True),
        )
    if "phone_number" not in columns:
        op.add_column(
            "users",
            sa.Column("phone_number", sa.String(50), nullable=True),
        )


def downgrade() -> None:
    conn = op.get_bind()
    inspector = sa.inspect(conn)
    columns = [c["name"] for c in inspector.get_columns("users")]
    if "avatar_url" in columns:
        op.drop_column("users", "avatar_url")
    if "phone_number" in columns:
        op.drop_column("users", "phone_number")
