"""
Script to safely remove EXPLICITLY specified user accounts and their related records.

Safety guardrails:
- Does NOT delete anyone by default.
- Requires an explicit list of email addresses via --emails.
- Requires explicit confirmation (either typing DELETE interactively or passing --confirm DELETE).

Usage (from backend/ directory):
    # For local database (interactive confirmation):
    ./venv/bin/python3 -m scripts.cleanup_all_junk_users --emails user1@example.com user2@example.com

    # For Render / Remote PostgreSQL database:
    DATABASE_URL="postgres://..." ./venv/bin/python3 -m scripts.cleanup_all_junk_users --emails user1@example.com
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

# Add backend directory to sys.path if needed
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models.daily_update import DailyUpdate
from app.models.email_otp import EmailOTP
from app.models.employee_profile import EmployeeProfile
from app.models.notification import Notification
from app.models.task import Task
from app.models.task_comment import TaskComment
from app.models.task_submission import TaskSubmission
from app.models.user import User


def cleanup_explicit_accounts(emails: list[str], confirm_token: str | None = None) -> None:
    cleaned_emails = sorted({e.strip().lower() for e in emails if e and e.strip()})
    if not cleaned_emails:
        raise ValueError("Refusing to run: you must pass at least one explicit email address via --emails.")

    db: Session = SessionLocal()
    try:
        target_users = db.scalars(
            select(User).where(func.lower(User.email).in_(cleaned_emails))
        ).all()

        if not target_users:
            print("ℹ️ None of the specified email addresses were found in the database.")
            return

        print(f"🔍 Found {len(target_users)} matching account(s) selected for deletion:")
        for u in target_users:
            role_label = u.role.name if u.role else "Unknown"
            print(f"  - ID: {u.id:<4} | Email: {u.email:<30} | Name: {u.full_name:<20} | Role: {role_label}")

        missing = sorted(set(cleaned_emails) - {u.email.strip().lower() for u in target_users})
        if missing:
            print(f"⚠️ Not found (skipped): {', '.join(missing)}")

        if confirm_token is not None:
            if confirm_token != "DELETE":
                print("❌ Aborted: --confirm must be exactly DELETE.")
                return
        else:
            typed = input("\nType DELETE to permanently remove the account(s) listed above: ").strip()
            if typed != "DELETE":
                print("❌ Aborted: confirmation did not match DELETE. No accounts were modified.")
                return

        target_user_ids = [u.id for u in target_users]
        target_emails_lower = [u.email.strip().lower() for u in target_users]

        print("\n🗑️ Cleaning up related records...")

        # 1. Delete task comments
        comments_deleted = db.execute(
            delete(TaskComment).where(TaskComment.user_id.in_(target_user_ids))
        ).rowcount
        print(f"  • Deleted {comments_deleted} task comments.")

        # 2. Delete notifications
        notifs_deleted = db.execute(
            delete(Notification).where(Notification.user_id.in_(target_user_ids))
        ).rowcount
        print(f"  • Deleted {notifs_deleted} notifications.")

        # 3. Delete task submissions
        submissions_deleted = db.execute(
            delete(TaskSubmission).where(TaskSubmission.submitted_by_id.in_(target_user_ids))
        ).rowcount
        print(f"  • Deleted {submissions_deleted} task submissions.")

        # 4. Nullify manager references in employee profiles
        db.query(EmployeeProfile).filter(
            EmployeeProfile.manager_id.in_(target_user_ids)
        ).update({EmployeeProfile.manager_id: None}, synchronize_session=False)

        # 5. Nullify reviewer references in daily updates
        db.query(DailyUpdate).filter(
            DailyUpdate.reviewed_by_id.in_(target_user_ids)
        ).update({DailyUpdate.reviewed_by_id: None}, synchronize_session=False)

        # 6. Delete daily updates
        updates_deleted = db.execute(
            delete(DailyUpdate).where(DailyUpdate.user_id.in_(target_user_ids))
        ).rowcount
        print(f"  • Deleted {updates_deleted} daily updates.")

        # 7. Delete tasks assigned to or created by these users
        tasks_to_delete = db.scalars(
            select(Task.id).where(
                (Task.assignee_id.in_(target_user_ids)) | (Task.created_by_id.in_(target_user_ids))
            )
        ).all()

        if tasks_to_delete:
            db.execute(delete(TaskComment).where(TaskComment.task_id.in_(tasks_to_delete)))
            db.execute(delete(TaskSubmission).where(TaskSubmission.task_id.in_(tasks_to_delete)))
            tasks_deleted = db.execute(delete(Task).where(Task.id.in_(tasks_to_delete))).rowcount
            print(f"  • Deleted {tasks_deleted} tasks associated with selected accounts.")

        # 8. Delete employee profiles
        profiles_deleted = db.execute(
            delete(EmployeeProfile).where(EmployeeProfile.user_id.in_(target_user_ids))
        ).rowcount
        print(f"  • Deleted {profiles_deleted} employee profiles.")

        # 9. Delete OTP records for the specified emails only
        otps_deleted = db.execute(
            delete(EmailOTP).where(func.lower(EmailOTP.email).in_(target_emails_lower))
        ).rowcount
        print(f"  • Deleted {otps_deleted} OTP records.")

        # 10. Delete the users themselves
        users_deleted = db.execute(
            delete(User).where(User.id.in_(target_user_ids))
        ).rowcount

        db.commit()
        print(f"\n✅ Successfully removed {users_deleted} selected account(s).")

    except Exception as exc:
        db.rollback()
        print(f"\n❌ Error cleaning up accounts: {exc}")
        raise
    finally:
        db.close()


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Safely delete explicitly listed user accounts (requires --emails and DELETE confirmation)."
    )
    parser.add_argument(
        "--emails",
        nargs="+",
        required=True,
        help="Explicit email address(es) to delete.",
    )
    parser.add_argument(
        "--confirm",
        default=None,
        help="Pass DELETE to skip interactive confirmation prompt.",
    )
    args = parser.parse_args()
    cleanup_explicit_accounts(args.emails, confirm_token=args.confirm)


if __name__ == "__main__":
    main()
