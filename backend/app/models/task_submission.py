from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING

# pyrefly: ignore [missing-import]
from sqlalchemy import DateTime, ForeignKey, Text, func
# pyrefly: ignore [missing-import]
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.task import Task
    from app.models.user import User


class TaskSubmission(Base):
    """
    A record of an employee submitting completed work on a task. Kept as
    its own table (rather than just a status flip) so:
      - there's a real "deliverable" object with its own notes/timestamp,
        matching what "submit completed work" implies beyond a status enum
      - a task can be resubmitted (e.g. sent back for rework, then
        resubmitted) without losing the history of prior submissions
      - the manager's "recent submissions" view has something to query
        that isn't just "tasks whose status recently changed"
    """

    __tablename__ = "task_submissions"

    id: Mapped[int] = mapped_column(primary_key=True)
    task_id: Mapped[int] = mapped_column(ForeignKey("tasks.id"), nullable=False, index=True)
    submitted_by_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)

    # What the employee is telling their manager about the completed work —
    # a summary, a link, notes on approach, etc. Optional: some tasks are
    # self-explanatory when marked done.
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    attachment_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    proof_link: Mapped[str | None] = mapped_column(Text, nullable=True)

    submitted_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    task: Mapped["Task"] = relationship(foreign_keys=[task_id], back_populates="submissions")
    submitted_by: Mapped["User"] = relationship(foreign_keys=[submitted_by_id])

    def __repr__(self) -> str:
        return f"<TaskSubmission id={self.id} task_id={self.task_id}>"
