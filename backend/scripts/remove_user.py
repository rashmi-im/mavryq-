import sys
import os

# Add backend directory to sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.database.session import SessionLocal
from app.models.user import User
from app.models.employee_profile import EmployeeProfile
from app.models.task import Task
from app.models.task_comment import TaskComment
from app.models.task_submission import TaskSubmission
from app.models.daily_update import DailyUpdate
from app.models.notification import Notification

def delete_user_by_email(email_to_remove: str):
    db = SessionLocal()
    user = db.query(User).filter(User.email.ilike(f"%{email_to_remove.strip()}%")).first()
    if not user:
        # Also try searching by name
        user = db.query(User).filter(User.full_name.ilike(f"%{email_to_remove.strip()}%")).first()
    
    if not user:
        print(f"❌ User '{email_to_remove}' not found in database.")
        db.close()
        return

    print(f"⚠️ Found User: ID {user.id} | Name: {user.full_name} | Email: {user.email}")
    
    try:
        # Clean up foreign key references
        db.query(TaskComment).filter(TaskComment.user_id == user.id).delete(synchronize_session=False)
        db.query(TaskSubmission).filter(TaskSubmission.user_id == user.id).delete(synchronize_session=False)
        db.query(DailyUpdate).filter(DailyUpdate.user_id == user.id).delete(synchronize_session=False)
        db.query(Notification).filter(Notification.user_id == user.id).delete(synchronize_session=False)
        
        # Unassign or delete tasks
        db.query(Task).filter(Task.assignee_id == user.id).update({"assignee_id": None}, synchronize_session=False)
        db.query(Task).filter(Task.creator_id == user.id).delete(synchronize_session=False)
        
        # Delete profile and user
        db.query(EmployeeProfile).filter(EmployeeProfile.user_id == user.id).delete(synchronize_session=False)
        db.delete(user)
        
        db.commit()
        print(f"✅ Successfully deleted user '{user.full_name}' ({user.email}) from database!")
    except Exception as exc:
        db.rollback()
        print(f"❌ Error deleting user: {exc}")
    finally:
        db.close()

if __name__ == "__main__":
    target = sys.argv[1] if len(sys.argv) > 1 else "charu"
    delete_user_by_email(target)
