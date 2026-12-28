from __future__ import annotations

from datetime import date
from typing import TYPE_CHECKING, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

if TYPE_CHECKING:
    from app.models.task import Task

TaskPriorityLiteral = Literal["low", "medium", "high", "urgent"]
TaskStatusLiteral = Literal["pending", "in_progress", "completed"]


from app.schemas.submission import TaskSubmissionRead


class TaskAssigneeRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str


class TaskRead(BaseModel):
    id: int
    title: str
    description: str | None
    priority: TaskPriorityLiteral
    status: TaskStatusLiteral
    assigned_date: date
    due_date: date | None
    blocker_note: str | None
    is_overdue: bool
    assignee: TaskAssigneeRead
    latest_submission: TaskSubmissionRead | None = None
    comments_count: int = 0

    @classmethod
    def from_model(cls, task: "Task") -> "TaskRead":
        latest_sub = None
        if getattr(task, "submissions", None) and len(task.submissions) > 0:
            latest_sub = TaskSubmissionRead.from_model(task.submissions[0])

        comments_cnt = len(getattr(task, "comments", [])) if hasattr(task, "comments") else 0

        return cls(
            id=task.id,
            title=task.title,
            description=task.description,
            priority=task.priority,  # type: ignore[arg-type]
            status=task.status,  # type: ignore[arg-type]
            assigned_date=task.assigned_date,
            due_date=task.due_date,
            blocker_note=task.blocker_note,
            is_overdue=task.is_overdue,
            assignee=TaskAssigneeRead.model_validate(task.assignee),
            latest_submission=latest_sub,
            comments_count=comments_cnt,
        )


class TaskStatusUpdate(BaseModel):
    status: TaskStatusLiteral


class TaskCreate(BaseModel):
    """
    Manager-only task creation payload (see POST /manager/tasks).
    Deliberately has no `created_by_id` field — that's always taken from
    the authenticated manager server-side, never from the request body.
    """

    title: str = Field(min_length=1, max_length=255)
    description: str | None = None
    priority: TaskPriorityLiteral = "medium"
    status: TaskStatusLiteral = "pending"
    assigned_date: date
    due_date: date | None = None
    assignee_id: int
    blocker_note: str | None = None

    @field_validator("title")
    @classmethod
    def title_not_blank(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("title cannot be blank")
        return v

    @model_validator(mode="after")
    def due_date_on_or_after_assigned_date(self) -> "TaskCreate":
        if self.due_date is not None and self.due_date < self.assigned_date:
            raise ValueError("due_date cannot be before assigned_date")
        return self


class TaskSummary(BaseModel):
    """Personal (employee) task completion snapshot."""

    total: int
    pending: int
    in_progress: int
    completed: int
    overdue: int
    upcoming_7_days: int
    completion_rate: float  # 0-100, completed / total (0 if total is 0)
