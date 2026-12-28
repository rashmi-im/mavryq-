"""
Script to safely remove all user accounts created with @gmail.com emails,
along with their associated tasks, daily updates, notifications, comments,
profiles, and OTP records from the database.

Usage (from backend/ directory):
    python -m scripts.remove_gmail_users
    # Or using the virtual environment:
    ./venv/bin/python3 -m scripts.remove_gmail_users
"""
from __future__ import annotations

import sys
from pathlib import Path

# Add backend directory to sys.path if needed
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import select, delete
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models.user import User
from app.models.employee_profile import EmployeeProfile
from app.models.task import Task
from app.models.task_submission import TaskSubmission
from app.models.task_comment import TaskComment
from app.models.daily_update import DailyUpdate
from app.models.notification import Notification
from app.models.email_otp import EmailOTP


def remove_gmail_accounts() -> None:
    db: Session = SessionLocal()
    try:
        # Find all users with gmail.com in their email
        gmail_users = db.scalars(
            select(User).where(User.email.ilike("%gmail.com"))
        ).all()

        if not gmail_users:
            print("ℹ️ No user accounts with '@gmail.com' were found in the database.")
            # Also clean up any orphan OTPs with gmail.com
            otp_result = db.execute(
                delete(EmailOTP).where(EmailOTP.email.ilike("%gmail.com"))
            )
            db.commit()
            if otp_result.rowcount > 0:
                print(f"🧹 Cleaned up {otp_result.rowcount} pending OTP records for @gmail.com addresses.")
            return

        print(f"🔍 Found {len(gmail_users)} user account(s) ending with '@gmail.com':")
        for u in gmail_users:
            print(f"  - ID: {u.id} | Email: {u.email} | Name: {u.full_name} | Role: {u.role.name if u.role else 'Unknown'}")

        gmail_user_ids = [u.id for u in gmail_users]
        gmail_emails = [u.email for u in gmail_users]

        print("\n🗑️ Cleaning up related records...")

        # 1. Delete comments made by these users
        comments_deleted = db.execute(
            delete(TaskComment).where(TaskComment.user_id.in_(gmail_user_ids))
        ).rowcount
        print(f"  • Deleted {comments_deleted} task comments.")

        # 2. Delete notifications for these users
        notifs_deleted = db.execute(
            delete(Notification).where(Notification.user_id.in_(gmail_user_ids))
        ).rowcount
        print(f"  • Deleted {notifs_deleted} notifications.")

        # 3. Delete task submissions by these users
        submissions_deleted = db.execute(
            delete(TaskSubmission).where(TaskSubmission.submitted_by_id.in_(gmail_user_ids))
        ).rowcount
        print(f"  • Deleted {submissions_deleted} task submissions.")

        # 4. Nullify manager references in employee profiles where these users were managers
        db.query(EmployeeProfile).filter(
            EmployeeProfile.manager_id.in_(gmail_user_ids)
        ).update({EmployeeProfile.manager_id: None}, synchronize_session=False)

        # 5. Nullify reviewer references in daily updates where these users were reviewers
        db.query(DailyUpdate).filter(
            DailyUpdate.reviewed_by_id.in_(gmail_user_ids)
        ).update({DailyUpdate.reviewed_by_id: None}, synchronize_session=False)

        # 6. Delete daily updates written by these users
        updates_deleted = db.execute(
            delete(DailyUpdate).where(DailyUpdate.user_id.in_(gmail_user_ids))
        ).rowcount
        print(f"  • Deleted {updates_deleted} daily updates.")

        # 7. Delete tasks assigned to or created by these users
        # First find task IDs to delete comments/submissions on those tasks
        tasks_to_delete = db.scalars(
            select(Task.id).where(
                (Task.assignee_id.in_(gmail_user_ids)) | (Task.created_by_id.in_(gmail_user_ids))
            )
        ).all()

        if tasks_to_delete:
            db.execute(delete(TaskComment).where(TaskComment.task_id.in_(tasks_to_delete)))
            db.execute(delete(TaskSubmission).where(TaskSubmission.task_id.in_(tasks_to_delete)))
            tasks_deleted = db.execute(delete(Task).where(Task.id.in_(tasks_to_delete))).rowcount
            print(f"  • Deleted {tasks_deleted} tasks assigned to or created by gmail users.")

        # 8. Delete employee profiles
        profiles_deleted = db.execute(
            delete(EmployeeProfile).where(EmployeeProfile.user_id.in_(gmail_user_ids))
        ).rowcount
        print(f"  • Deleted {profiles_deleted} employee profiles.")

        # 9. Delete email OTPs
        otps_deleted = db.execute(
            delete(EmailOTP).where((EmailOTP.email.in_(gmail_emails)) | (EmailOTP.email.ilike("%gmail.com")))
        ).rowcount
        print(f"  • Deleted {otps_deleted} email OTP records.")

        # 10. Delete the users themselves
        users_deleted = db.execute(
            delete(User).where(User.id.in_(gmail_user_ids))
        ).rowcount

        db.commit()
        print(f"\n✅ Successfully removed all {users_deleted} @gmail.com user account(s) and associated data.")

    except Exception as exc:
        db.rollback()
        print(f"\n❌ Error removing @gmail.com users: {exc}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    remove_gmail_accounts()
