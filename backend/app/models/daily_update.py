from __future__ import annotations

from datetime import date, datetime
from typing import TYPE_CHECKING

# pyrefly: ignore [missing-import]
from sqlalchemy import Date, DateTime, Float, ForeignKey, String, Text
# pyrefly: ignore [missing-import]
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.models.mixins import TimestampMixin

if TYPE_CHECKING:
    from app.models.task import Task
    from app.models.user import User


class DailyUpdateStatus:
    """Fixed status values for daily work updates."""

    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"

    ALL = (PENDING, APPROVED, REJECTED)


class DailyUpdate(Base, TimestampMixin):
    """
    A daily work log submitted by an employee for a specific date (optionally
    tied to an assigned task), reviewed (approved or rejected with feedback)
    by a manager.
    """

    __tablename__ = "daily_updates"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    task_id: Mapped[int | None] = mapped_column(ForeignKey("tasks.id"), nullable=True, index=True)
    date: Mapped[date] = mapped_column(Date, nullable=False, index=True)

    # Detailed work summary filled by the employee
    description: Mapped[str] = mapped_column(Text, nullable=False)
    hours_spent: Mapped[float | None] = mapped_column(Float, nullable=True)
    attachment_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    proof_link: Mapped[str | None] = mapped_column(Text, nullable=True)

    status: Mapped[str] = mapped_column(
        String(20), nullable=False, default=DailyUpdateStatus.PENDING
    )

    # Manager review information
    manager_feedback: Mapped[str | None] = mapped_column(Text, nullable=True)
    reviewed_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    user: Mapped["User"] = relationship(foreign_keys=[user_id])
    task: Mapped["Task | None"] = relationship(foreign_keys=[task_id])
    reviewed_by: Mapped["User | None"] = relationship(foreign_keys=[reviewed_by_id])

    def __repr__(self) -> str:
        return f"<DailyUpdate id={self.id} user_id={self.user_id} task_id={self.task_id} date={self.date} status={self.status}>"

