"""add daily_updates table

Revision ID: 0004_add_daily_updates
Revises: 0003_add_task_submissions
Create Date: 2026-08-23

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0004_add_daily_updates"
down_revision: Union[str, None] = "0003_add_task_submissions"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "daily_updates",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("hours_spent", sa.Float(), nullable=True),
        sa.Column("status", sa.String(length=20), server_default="pending", nullable=False),
        sa.Column("manager_feedback", sa.Text(), nullable=True),
        sa.Column("reviewed_by_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            onupdate=sa.func.now(),
            nullable=False,
        ),
        sa.UniqueConstraint("user_id", "date", name="uq_user_daily_update_date"),
    )
    op.create_index("ix_daily_updates_user_id", "daily_updates", ["user_id"])
    op.create_index("ix_daily_updates_date", "daily_updates", ["date"])


def downgrade() -> None:
    op.drop_index("ix_daily_updates_date", table_name="daily_updates")
    op.drop_index("ix_daily_updates_user_id", table_name="daily_updates")
    op.drop_table("daily_updates")
