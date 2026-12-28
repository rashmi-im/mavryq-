from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING

from pydantic import BaseModel

if TYPE_CHECKING:
    from app.models.task_submission import TaskSubmission


class TaskSubmissionCreate(BaseModel):
    notes: str | None = None
    attachment_url: str | None = None
    proof_link: str | None = None


class TaskSubmissionRead(BaseModel):
    id: int
    task_id: int
    task_title: str
    employee_name: str
    notes: str | None
    attachment_url: str | None = None
    proof_link: str | None = None
    submitted_at: datetime

    @classmethod
    def from_model(cls, submission: "TaskSubmission") -> "TaskSubmissionRead":
        return cls(
            id=submission.id,
            task_id=submission.task_id,
            task_title=submission.task.title,
            employee_name=submission.submitted_by.full_name,
            notes=submission.notes,
            attachment_url=submission.attachment_url,
            proof_link=submission.proof_link,
            submitted_at=submission.submitted_at,
        )
