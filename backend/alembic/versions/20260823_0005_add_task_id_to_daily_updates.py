"""add task_id to daily_updates table

Revision ID: 0005_add_task_to_updates
Revises: 0004_add_daily_updates
Create Date: 2026-08-23

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0005_add_task_to_updates"
down_revision: Union[str, None] = "0004_add_daily_updates"

branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "daily_updates",
        sa.Column("task_id", sa.Integer(), sa.ForeignKey("tasks.id"), nullable=True),
    )
    op.create_index("ix_daily_updates_task_id", "daily_updates", ["task_id"])
    try:
        op.drop_constraint("uq_user_daily_update_date", "daily_updates", type_="unique")
    except Exception:
        pass


def downgrade() -> None:
    op.drop_index("ix_daily_updates_task_id", table_name="daily_updates")
    op.drop_column("daily_updates", "task_id")
