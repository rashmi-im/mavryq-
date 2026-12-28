"""
Script to create a 100% clean testing setup on the database with:
1. Manager: manager@example.com (Password: ChangeMe123!)
2. Employee: rashmi@example.com (Password: ChangeMe123!)

Removes all extra accounts to prevent any email bounce or duplicate user confusion.
"""
from __future__ import annotations

import sys
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

# pyrefly: ignore [missing-import]
from sqlalchemy import select, delete
# pyrefly: ignore [missing-import]
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models.user import User
from app.models.role import Role, RoleName
from app.models.employee_profile import EmployeeProfile
from app.models.task import Task
from app.models.task_submission import TaskSubmission
from app.models.task_comment import TaskComment
from app.models.daily_update import DailyUpdate
from app.models.notification import Notification
from app.models.email_otp import EmailOTP
from app.core.security import hash_password

KEEP_EMAILS = {"adheer@example.com", "manager@example.com", "rashmi@example.com"}


def setup_clean_env() -> None:
    db: Session = SessionLocal()
    try:
        # 1. Clean out all extra users
        all_users = db.scalars(select(User)).all()
        for u in all_users:
            if u.email.lower() not in KEEP_EMAILS:
                print(f"🧹 Deleting extra account: {u.email} ({u.full_name})")
                u_id = u.id
                db.execute(delete(TaskComment).where(TaskComment.user_id == u_id))
                db.execute(delete(Notification).where(Notification.user_id == u_id))
                db.execute(delete(TaskSubmission).where(TaskSubmission.submitted_by_id == u_id))
                db.execute(delete(DailyUpdate).where(DailyUpdate.user_id == u_id))
                db.query(DailyUpdate).filter(DailyUpdate.reviewed_by_id == u_id).update({DailyUpdate.reviewed_by_id: None}, synchronize_session=False)
                db.query(EmployeeProfile).filter(EmployeeProfile.manager_id == u_id).update({EmployeeProfile.manager_id: None}, synchronize_session=False)
                
                tasks_to_del = db.scalars(select(Task.id).where((Task.assignee_id == u_id) | (Task.created_by_id == u_id))).all()
                if tasks_to_del:
                    db.execute(delete(TaskComment).where(TaskComment.task_id.in_(tasks_to_del)))
                    db.execute(delete(TaskSubmission).where(TaskSubmission.task_id.in_(tasks_to_del)))
                    db.execute(delete(Task).where(Task.id.in_(tasks_to_del)))
                
                db.execute(delete(EmployeeProfile).where(EmployeeProfile.user_id == u_id))
                db.execute(delete(User).where(User.id == u_id))

        db.commit()

        # 2. Setup Manager Adheer
        mgr_role = db.scalar(select(Role).where(Role.name == RoleName.MANAGER))
        emp_role = db.scalar(select(Role).where(Role.name == RoleName.EMPLOYEE))

        mgr = db.scalar(select(User).where(User.email == "adheer@example.com"))
        if not mgr:
            mgr = User(
                email="adheer@example.com",
                full_name="Adheer",
                hashed_password=hash_password("Password123!"),
                role_id=mgr_role.id,
                is_active=True,
            )
            db.add(mgr)
            db.flush()
        else:
            mgr.role_id = mgr_role.id
            mgr.full_name = "Adheer"
            mgr.is_active = True

        # 3. Setup Employee Rashmi Mandal
        emp = db.scalar(select(User).where(User.email == "rashmi@example.com"))
        if not emp:
            emp = User(
                email="rashmi@example.com",
                full_name="Rashmi Mandal",
                hashed_password=hash_password("ChangeMe123!"),
                role_id=emp_role.id,
                is_active=True,
            )
            db.add(emp)
            db.flush()
            db.add(EmployeeProfile(user_id=emp.id, department="Engineering", job_title="AI Engineer", hire_date=date.today(), manager_id=mgr.id))
        else:
            emp.role_id = emp_role.id
            emp.full_name = "Rashmi Mandal"
            emp.hashed_password = hash_password("ChangeMe123!")
            emp.is_active = True
            if emp.employee_profile is None:
                db.add(EmployeeProfile(user_id=emp.id, department="Engineering", job_title="AI Engineer", hire_date=date.today(), manager_id=mgr.id))
            else:
                emp.employee_profile.manager_id = mgr.id

        db.commit()

        print("\n✨ PERFECT CLEAN TESTING ACCOUNTS:")
        remaining = db.scalars(select(User)).all()
        for u in remaining:
            print(f"  • Role: {u.role.name:<10} | Email: {u.email:<25} | Name: {u.full_name}")

    finally:
        db.close()


if __name__ == "__main__":
    setup_clean_env()
