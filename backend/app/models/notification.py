from __future__ import annotations

from typing import TYPE_CHECKING

# pyrefly: ignore [missing-import]
from sqlalchemy import ForeignKey, String, Text
# pyrefly: ignore [missing-import]
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base
from app.models.mixins import TimestampMixin

if TYPE_CHECKING:
    from app.models.user import User


class NotificationType:
    TASK_ASSIGNED = "task_assigned"
    TASK_DEADLINE = "task_deadline"
    TASK_OVERDUE = "task_overdue"
    UPDATE_APPROVED = "update_approved"
    UPDATE_REJECTED = "update_rejected"
    UPDATE_SUBMITTED = "update_submitted"
    TASK_SUBMITTED = "task_submitted"
    TASK_COMMENT = "task_comment"
    TASK_REVISION_REQUESTED = "task_revision_requested"
    GENERAL = "general"


class Notification(Base, TimestampMixin):
    """
    In-app notifications for users (e.g. task assignments, daily work approvals/rejections).
    """

    __tablename__ = "notifications"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)

    title: Mapped[str] = mapped_column(String(200), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    type: Mapped[str] = mapped_column(String(50), nullable=False, default=NotificationType.GENERAL)
    link_url: Mapped[str | None] = mapped_column(String(255), nullable=True)
    is_read: Mapped[bool] = mapped_column(default=False, nullable=False, index=True)

    def __repr__(self) -> str:
        return f"<Notification id={self.id} user_id={self.user_id} title={self.title!r} is_read={self.is_read}>"
