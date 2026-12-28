from __future__ import annotations

from datetime import date
from typing import TYPE_CHECKING

# pyrefly: ignore [missing-import]
from sqlalchemy import Date, ForeignKey, String, Text
# pyrefly: ignore [missing-import]
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.models.mixins import TimestampMixin

if TYPE_CHECKING:
    from app.models.task_comment import TaskComment
    from app.models.task_submission import TaskSubmission
    from app.models.user import User


class TaskPriority:
    """Fixed priority levels. Plain string constants (see RoleName for why)."""

    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    URGENT = "urgent"

    ALL = (LOW, MEDIUM, HIGH, URGENT)


class TaskStatus:
    """
    Fixed status values. Deliberately does NOT include "overdue" — overdue
    is derived (due_date < today and status != completed), never stored, so
    it can't drift out of sync with the calendar. See Task.is_overdue.
    """

    PENDING = "pending"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"

    ALL = (PENDING, IN_PROGRESS, COMPLETED)


class Task(Base, TimestampMixin):
    """A unit of work assigned by a manager to an employee."""

    __tablename__ = "tasks"

    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)

    priority: Mapped[str] = mapped_column(String(20), nullable=False, default=TaskPriority.MEDIUM)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default=TaskStatus.PENDING)

    assigned_date: Mapped[date] = mapped_column(Date, nullable=False)
    due_date: Mapped[date | None] = mapped_column(Date, nullable=True)

    # Free-text blocker note an employee can attach to a task that's stuck.
    # Feeds the manager "recurring blockers" analytics view.
    blocker_note: Mapped[str | None] = mapped_column(Text, nullable=True)

    assignee_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    created_by_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)

    assignee: Mapped["User"] = relationship(foreign_keys=[assignee_id])
    created_by: Mapped["User"] = relationship(foreign_keys=[created_by_id])
    submissions: Mapped[list["TaskSubmission"]] = relationship(
        "TaskSubmission",
        back_populates="task",
        order_by="desc(TaskSubmission.submitted_at)",
        cascade="all, delete-orphan",
    )
    comments: Mapped[list["TaskComment"]] = relationship(
        "TaskComment",
        back_populates="task",
        order_by="asc(TaskComment.created_at)",
        cascade="all, delete-orphan",
    )

    @property
    def is_overdue(self) -> bool:
        if self.status == TaskStatus.COMPLETED or self.due_date is None:
            return False
        return self.due_date < date.today()

    def __repr__(self) -> str:
        return f"<Task id={self.id} title={self.title!r} status={self.status}>"
