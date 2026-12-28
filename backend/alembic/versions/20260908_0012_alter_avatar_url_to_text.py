"""alter avatar_url column to Text in users table

Revision ID: 0012_alter_avatar_url_to_text
Revises: 0011_add_avatar_and_phone
Create Date: 2026-09-08

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0012_alter_avatar_url_to_text"
down_revision: Union[str, None] = "0011_add_avatar_and_phone"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    conn = op.get_bind()
    inspector = sa.inspect(conn)
    columns = [c["name"] for c in inspector.get_columns("users")]
    if "avatar_url" in columns:
        op.alter_column(
            "users",
            "avatar_url",
            type_=sa.Text(),
            existing_type=sa.String(512),
            existing_nullable=True,
        )


def downgrade() -> None:
    conn = op.get_bind()
    inspector = sa.inspect(conn)
    columns = [c["name"] for c in inspector.get_columns("users")]
    if "avatar_url" in columns:
        op.alter_column(
            "users",
            "avatar_url",
            type_=sa.String(512),
            existing_type=sa.Text(),
            existing_nullable=True,
        )
