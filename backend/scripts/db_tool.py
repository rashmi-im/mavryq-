import sys
import os

# Add backend directory to sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.database.session import SessionLocal
from app.models.user import User
from app.models.task import Task

def view_data():
    db = SessionLocal()
    print("=" * 60)
    print(" 👥 USERS TABLE")
    print("=" * 60)
    users = db.query(User).all()
    for u in users:
        role_name = u.role.name if u.role else "No Role"
        print(f"  ID: {u.id:<4} | Name: {u.full_name:<20} | Email: {u.email:<25} | Role: {role_name}")
    
    print("\n" + "=" * 60)
    print(" 📋 RECENT TASKS TABLE (Top 10)")
    print("=" * 60)
    tasks = db.query(Task).order_by(Task.id.desc()).limit(10).all()
    for t in tasks:
        assignee_name = t.assignee.full_name if t.assignee else "Unassigned"
        print(f"  Task ID: {t.id:<4} | Title: {t.title:<25} | Assignee: {assignee_name:<20} | Status: {t.status}")
    print("=" * 60 + "\n")
    db.close()

if __name__ == "__main__":
    view_data()
