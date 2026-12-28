"""add updated_at column to notifications table

Revision ID: 0010_add_notif_updated_at
Revises: 0009_add_task_comments
Create Date: 2026-08-31

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0010_add_notif_updated_at"
down_revision: Union[str, None] = "0009_add_task_comments"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Add updated_at column to notifications table if missing
    conn = op.get_bind()
    inspector = sa.inspect(conn)
    columns = [c["name"] for c in inspector.get_columns("notifications")]
    if "updated_at" not in columns:
        op.add_column(
            "notifications",
            sa.Column(
                "updated_at",
                sa.DateTime(timezone=True),
                server_default=sa.func.now(),
                nullable=False,
            ),
        )


def downgrade() -> None:
    conn = op.get_bind()
    inspector = sa.inspect(conn)
    columns = [c["name"] for c in inspector.get_columns("notifications")]
    if "updated_at" in columns:
        op.drop_column("notifications", "updated_at")
