# pyrefly: ignore [missing-import]
from pydantic import BaseModel


class ManagerOverview(BaseModel):
    total_employees: int
    total_tasks: int
    completed_tasks: int
    pending_tasks: int
    in_progress_tasks: int
    overdue_tasks: int
    team_completion_rate: float  # 0-100


class EmployeeRosterEntry(BaseModel):
    id: int
    full_name: str
    email: str
    department: str | None
    job_title: str | None
    is_active: bool = True
    total_tasks: int
    completed_tasks: int
    pending_tasks: int
    in_progress_tasks: int
    overdue_tasks: int
    completion_rate: float  # 0-100


class EmployeeStatusUpdate(BaseModel):
    is_active: bool



class FallingBehindEntry(BaseModel):
    employee_id: int
    employee_name: str
    overdue_count: int


class OverdueTaskEntry(BaseModel):
    task_id: int
    title: str
    employee_name: str
    due_date: str
    days_overdue: int
    priority: str


class WorkloadEntry(BaseModel):
    employee_id: int
    employee_name: str
    open_task_count: int  
    above_team_average: bool


class BlockerEntry(BaseModel):
    task_id: int
    title: str
    employee_name: str
    blocker_note: str


class ManagerAnalytics(BaseModel):
    falling_behind: list[FallingBehindEntry]
    frequently_delayed: list[OverdueTaskEntry]
    workload: list[WorkloadEntry]
    blockers: list[BlockerEntry]
    overall_completion_rate: float
    total_tasks: int = 0
