"""
Seeds the database with a manager, a handful of employees, and sample tasks
so Milestone 3's dashboards have real data to render against.

There's no self-registration or admin "create user" UI yet (out of scope
for Milestone 3 — dashboards are read/status-update only), so this script
is the only way to get login-able accounts locally. Roles ("manager",
"employee") are already seeded by the 0001_initial_schema migration; run
that (alembic upgrade head) before this script.

Usage (from backend/, with the venv active and DB reachable):
    python -m scripts.seed_data
"""
from __future__ import annotations

from datetime import date, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.database import SessionLocal
from app.models.employee_profile import EmployeeProfile
from app.models.role import Role, RoleName
from app.models.task import Task, TaskPriority, TaskStatus
from app.models.task_submission import TaskSubmission
from app.models.user import User

SEED_PASSWORD = "ChangeMe123!"  # same demo password for every seeded account


def get_or_create_user(
    db: Session, *, email: str, full_name: str, role_name: str
) -> User:
    existing = db.scalar(select(User).where(User.email == email))
    if existing:
        return existing

    role = db.scalar(select(Role).where(Role.name == role_name))
    if role is None:
        raise RuntimeError(
            f"Role '{role_name}' not found — run `alembic upgrade head` first."
        )

    user = User(
        email=email,
        full_name=full_name,
        hashed_password=hash_password(SEED_PASSWORD),
        role_id=role.id,
        is_active=True,
    )
    db.add(user)
    db.flush()
    return user


def seed() -> None:
    db = SessionLocal()
    try:
        manager = get_or_create_user(
            db, email="manager@example.com", full_name="Priya Nair", role_name=RoleName.MANAGER
        )

        employees_data = [
            ("alex.chen@example.com", "Alex Chen", "Engineering", "Software Engineer"),
            ("morgan.diaz@example.com", "Morgan Diaz", "Engineering", "QA Analyst"),
            ("sam.okafor@example.com", "Sam Okafor", "Design", "Product Designer"),
        ]

        employees: list[User] = []
        for email, full_name, department, job_title in employees_data:
            emp = get_or_create_user(db, email=email, full_name=full_name, role_name=RoleName.EMPLOYEE)
            if emp.employee_profile is None:
                db.add(
                    EmployeeProfile(
                        user_id=emp.id,
                        department=department,
                        job_title=job_title,
                        hire_date=date.today() - timedelta(days=200),
                        manager_id=manager.id,
                    )
                )
            employees.append(emp)

        db.flush()

        # Only seed tasks if none exist yet, so re-running this script is safe.
        if db.scalar(select(Task).limit(1)) is None:
            today = date.today()
            sample_tasks = [
                (employees[0], "Fix login redirect bug", TaskPriority.HIGH, TaskStatus.IN_PROGRESS, today - timedelta(days=1), today + timedelta(days=2), None),
                (employees[0], "Write unit tests for task API", TaskPriority.MEDIUM, TaskStatus.PENDING, today - timedelta(days=2), today + timedelta(days=5), None),
                (employees[0], "Migrate CI to new runner", TaskPriority.LOW, TaskStatus.COMPLETED, today - timedelta(days=10), today - timedelta(days=3), None),
                (employees[0], "Investigate slow dashboard query", TaskPriority.URGENT, TaskStatus.PENDING, today - timedelta(days=6), today - timedelta(days=1), "Blocked on staging DB access from IT."),
                (employees[1], "Regression test release 2.4", TaskPriority.HIGH, TaskStatus.IN_PROGRESS, today - timedelta(days=3), today + timedelta(days=1), None),
                (employees[1], "Update test plan doc", TaskPriority.LOW, TaskStatus.PENDING, today - timedelta(days=1), today + timedelta(days=7), None),
                (employees[1], "Retest overdue payments flow", TaskPriority.MEDIUM, TaskStatus.PENDING, today - timedelta(days=8), today - timedelta(days=4), "Waiting on fixed build from engineering."),
                (employees[2], "Redesign onboarding flow", TaskPriority.MEDIUM, TaskStatus.IN_PROGRESS, today - timedelta(days=5), today + timedelta(days=4), None),
                (employees[2], "Deliver icon set v2", TaskPriority.LOW, TaskStatus.COMPLETED, today - timedelta(days=12), today - timedelta(days=6), None),
                (employees[2], "Audit accessibility contrast", TaskPriority.HIGH, TaskStatus.PENDING, today - timedelta(days=4), today - timedelta(days=2), "Blocked on staging DB access from IT."),
            ]
            for assignee, title, priority, status, assigned, due, blocker in sample_tasks:
                task = Task(
                    title=title,
                    description=f"{title} — seeded sample task.",
                    priority=priority,
                    status=status,
                    assigned_date=assigned,
                    due_date=due,
                    blocker_note=blocker,
                    assignee_id=assignee.id,
                    created_by_id=manager.id,
                )
                db.add(task)
                db.flush()

                # For tasks seeded as already-completed, also seed the
                # submission record that would have been created by the
                # real "submit completed work" action, so /manager/
                # submissions/recent has real data to show.
                if status == TaskStatus.COMPLETED:
                    db.add(
                        TaskSubmission(
                            task_id=task.id,
                            submitted_by_id=assignee.id,
                            notes=f"Completed: {title.lower()}. Ready for review.",
                        )
                    )

        db.commit()
        print(f"Seeded manager + {len(employees)} employees. Demo password for all accounts: {SEED_PASSWORD}")
        print(f"  Manager login:  {manager.email}")
        for emp in employees:
            print(f"  Employee login: {emp.email}")
    finally:
        db.close()


if __name__ == "__main__":
    seed()
