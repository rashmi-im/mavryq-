"""add attachment_url and proof_link to task_submissions and daily_updates

Revision ID: 0008_add_attachments_and_links
Revises: 0007_add_notifications
Create Date: 2026-08-26

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0008_add_attachments_and_links"
down_revision: Union[str, None] = "0007_add_notifications"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("task_submissions", sa.Column("attachment_url", sa.Text(), nullable=True))
    op.add_column("task_submissions", sa.Column("proof_link", sa.Text(), nullable=True))

    op.add_column("daily_updates", sa.Column("attachment_url", sa.Text(), nullable=True))
    op.add_column("daily_updates", sa.Column("proof_link", sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column("daily_updates", "proof_link")
    op.drop_column("daily_updates", "attachment_url")

    op.drop_column("task_submissions", "proof_link")
    op.drop_column("task_submissions", "attachment_url")
