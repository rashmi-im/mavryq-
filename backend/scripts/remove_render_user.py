import sys
import os
# pyrefly: ignore [missing-import]
from sqlalchemy import create_engine, text

def remove_user_from_url(db_url: str, target: str):
    if db_url.startswith("postgres://"):
        db_url = db_url.replace("postgres://", "postgresql://", 1)
    
    print(f"📡 Connecting to database...")
    engine = create_engine(db_url)
    
    with engine.connect() as conn:
        trans = conn.begin()
        try:
            res = conn.execute(
                text("SELECT id, full_name, email FROM users WHERE email ILIKE :t OR full_name ILIKE :t"),
                {"t": f"%{target.strip()}%"}
            ).fetchall()
            if not res:
                print(f"❌ User matching '{target}' not found in target database.")
                return
            
            for row in res:
                u_id, u_name, u_email = row[0], row[1], row[2]
                print(f"⚠️ Deleting User ID {u_id}: '{u_name}' ({u_email})...")
                
                # Delete comments, submissions, daily updates, tasks
                conn.execute(text("DELETE FROM task_comments WHERE user_id = :uid OR task_id IN (SELECT id FROM tasks WHERE assignee_id = :uid)"), {"uid": u_id})
                conn.execute(text("DELETE FROM task_submissions WHERE submitted_by = :uid OR task_id IN (SELECT id FROM tasks WHERE assignee_id = :uid)"), {"uid": u_id})
                conn.execute(text("DELETE FROM daily_updates WHERE user_id = :uid"), {"uid": u_id})
                conn.execute(text("DELETE FROM tasks WHERE assignee_id = :uid OR creator_id = :uid"), {"uid": u_id})
                
                # Delete notifications and profile
                conn.execute(text("DELETE FROM notifications WHERE user_id = :uid"), {"uid": u_id})
                conn.execute(text("DELETE FROM employee_profiles WHERE user_id = :uid"), {"uid": u_id})
                
                # Delete user
                conn.execute(text("DELETE FROM users WHERE id = :uid"), {"uid": u_id})
                print(f"✅ Successfully deleted '{u_name}' ({u_email})!")
                
            trans.commit()
        except Exception as exc:
            trans.rollback()
            print(f"❌ Error during deletion: {exc}")

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python backend/scripts/remove_render_user.py <RENDER_EXTERNAL_DB_URL> <email_or_name>")
        sys.exit(1)
    target = sys.argv[2] if len(sys.argv) > 2 else "testing"
    remove_user_from_url(sys.argv[1], target)
