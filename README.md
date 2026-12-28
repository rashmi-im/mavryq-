# 🌿 MAVRYQ

An outcome-driven, production-ready employee task management, daily work logging, and team operations platform built with **FastAPI (Python 3.10+)**, **React 18 (TypeScript + Vite)**, **PostgreSQL**, **SQLAlchemy 2.0**, and **Alembic**.

---

## 💻 Local Development URLs

* **Frontend Web Application:** [http://localhost:5173](http://localhost:5173)
* **Backend REST API:** [http://localhost:8000](http://localhost:8000)
* **API Documentation (Swagger UI):** [http://localhost:8000/docs](http://localhost:8000/docs)
* **Health Check & DB Diagnostics:** [http://localhost:5173/api/health/db](http://localhost:5173/api/health/db)

> *Production deployment URLs will be added here after the fresh deployment.*

---

## 📑 Table of Contents
1. [Architecture & Data Flow](#-architecture--data-flow)
2. [Key Features Overview](#-key-features-overview)
3. [Developer Quick Start (Under 5 Minutes)](#-developer-quick-start)
4. [Pre-Seeded Accounts](#-pre-seeded-accounts)
5. [Environment Variables Reference](#-environment-variables-reference)
6. [Database Schema & Models](#-database-schema--models)
7. [API Endpoints Reference](#-api-endpoints-reference)
8. [Project Structure Tour](#-project-structure-tour)
9. [Design System & Theme Engine](#-design-system--theme-engine)
10. [Email Notifications & Setup](#-email-notifications--setup)
11. [Recent Updates](#-recent-updates)
12. [Troubleshooting & Verification](#-troubleshooting--verification)

---

## 🏛 Architecture & Data Flow

```mermaid
graph TD
    User([Browser Client]) -->|React 18 + TS + Vite| FE[Frontend App :5173 / Render]
    FE -->|API Base Auto-Detect /api/*| BE[FastAPI Backend :8000 / Render]
    BE -->|JWT Auth & RBAC| Security[app/core/security.py]
    BE -->|SQLAlchemy 2.0 ORM| DB[(PostgreSQL Database)]
    BE -->|Static Uploads /uploads| FS[File System Storage]
    BE -->|Automated Deadline Alerts| APScheduler[app/services/reminder_service.py]
    BE -->|Multi-Channel Email Dispatcher| Email[app/services/email.py]
```

### High-Level Tech Stack
* **Frontend:** React 18, TypeScript, Vite, Vanilla CSS with custom properties (`tokens.css`), Lucide Icons.
* **Backend:** FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic, Uvicorn, Direct Bcrypt, Python-Jose (JWT), APScheduler.
* **Database:** PostgreSQL (production-ready Render Postgres DB).
* **Storage:** Multipart upload with image lightbox previews (`backend/uploads/`).
* **Email Engine:** Multi-channel dispatcher (Direct Gmail SSL Port 465 / 587, Resend API, Brevo API).

---

## ✨ Key Features Overview

### 1. Instant 1-Click Registration & Enterprise Security
* **1-Click Direct Registration:** Team members sign up instantly on `/signup` with Name, Work Email, Role (Employee or Manager), Department, and Job Title. No OTP wait!
* **Enterprise Security Standards:**
  * **Strong Password Validation:** Minimum 8 characters requiring letters, numbers & special characters.
  * **Salted Bcrypt Password Hashing:** Direct native `bcrypt` engine compatible with Python 3.12.
  * **Brute-Force & Rate-Limiting Protection:** 5 consecutive failed login attempts lock out the account for 5 minutes (`HTTP 429`).
  * **Signed JWT Bearer Sessions:** 8-hour access tokens with strict Role-Based Access Control (RBAC) enforced on every endpoint.

### 2. User-Friendly Non-Technical Interface
* **Intuitive Business Terminology:** Technical jargon (such as *pipeline*, *velocity*, *deployed*) replaced across all dashboards, reports, and CSV downloads with human-friendly non-technical terms:
  * `Active Pipeline` $\rightarrow$ **`Ongoing Work`** / **`Work in Progress`**
  * `Team Velocity` / `Department Velocity` $\rightarrow$ **`Team Completion Speed`** / **`Department Speed & Output`**
  * `Team Members Deployed` $\rightarrow$ **`Active Team Members`**
  * `Next in Pipeline` $\rightarrow$ **`Upcoming Tasks`**
  * `Performance & Velocity Report` $\rightarrow$ **`Performance & Output Speed Report`**

### 3. Task Discussion & Bi-Directional Message Threads
* **Instant Clarification & Replies:** Employees and managers communicate directly on any task via interactive chat threads (`TaskDiscussionModal`).
* **Active Blocker Reporting:** Employees flag active blockers by checking `Flag as Active Blocker` (`✋ I'm Blocked / Need Help`) when commenting or updating a task. This:
  * Attaches a `blocker_note` to the task.
  * Dispatches an instant high-priority alert to the manager: `✋ Task Blocker Reported: '[Task Title]'`.
  * Moves the task into the manager's **Blocker & Help Requests** view on the manager dashboard (`/manager/analytics`).
* **Revision & Rejection Workflow:** Managers reject completed submissions with specific feedback notes, reopening the task to `in_progress` and alerting the employee.

### 4. Deliverable Management & Multi-Platform Links
* **Rich Link Formatter:** Auto-detects and formats deliverable URLs with dedicated brand badges:
  * 🎨 **Canva** (`canva.com`)
  * 🎯 **Figma** (`figma.com`)
  * 💻 **GitHub** (`github.com`)
  * 📄 **Google Docs / Drive** (`docs.google.com`, `drive.google.com`)
  * 🎥 **Loom** (`loom.com`)
  * 📝 **Notion** (`notion.so`)
* **Screenshot & PDF Attachments:** In-app multipart file upload with full-size lightbox image preview.

### 5. Outcome-Driven Daily Updates
* **Task-Linked Work Logging:** Employees record what was accomplished today against assigned tasks with proof deliverables.
* **Manager Review Workflow:** One-click Approve or Request Revisions with manager notes.

### 6. Automated Deadline Alerts & Reminders
* **Background Scheduler:** APScheduler automatically inspects upcoming due dates and triggers in-app alerts and email notifications at 2 days prior, 1 day prior, and on overdue deadlines.

### 7. Interactive Manager Command Center
* **1-Click Quick Metric Cards:** KPI cards (*Active Workforce*, *Ongoing Work*, *Completion Rate*, *Critical / Overdue*) immediately open filtered views.
* **Roster Management:** View capacity, assigned tasks, and offboard employees while preserving historical logs.

### 8. Dedicated Completed Tasks Workspace
* **Dedicated `/completed` View:** 1-click sidebar navigation and dashboard tabs allowing employees to easily review their achievements and submitted deliverables.

---

## 🚀 Developer Quick Start

### Prerequisites
* **Node.js** >= 18.0.0
* **Python** >= 3.10
* **PostgreSQL** running locally on port `5432` (or remote Render Postgres)
* **Git**

### Step 1: Clone & Open Repository
```bash
git clone https://github.com/rashmi-im/mavryq-.git
cd WorkOrbit
```

### Step 2: Setup Backend
```bash
cd backend

# 1. Create and activate Python virtual environment
python3 -m venv venv
source venv/bin/activate       # On Windows: venv\Scripts\activate

# 2. Install dependencies
pip install -r requirements.txt

# 3. Setup environment variables
cp .env.example .env

# 4. Run database migrations
./venv/bin/python -m alembic upgrade head

# 5. Seed sample demo data or setup clean testing environment
./venv/bin/python -m scripts.seed_data
# Alternatively, to create clean testing accounts (manager@example.com & rashmi@example.com):
./venv/bin/python -m scripts.setup_clean_test_env

# 6. Database Utility Scripts:
# View users and tasks in terminal:
./venv/bin/python scripts/db_tool.py
# Safely remove a user from production/local DB:
./venv/bin/python scripts/remove_render_user.py "<DATABASE_URL>"

# 7. Start the FastAPI server
./venv/bin/python -m uvicorn app.main:app --reload --port 8000
```
* **API Documentation (Swagger UI):** [http://localhost:8000/docs](http://localhost:8000/docs)
* **Health Check:** [http://localhost:8000/api/health/db](http://localhost:8000/api/health/db)

### Step 3: Setup Frontend
```bash
cd frontend

# 1. Install Node dependencies
npm install

# 2. Start Vite development server
npm run dev
```
* **Web Application:** [http://localhost:5173/](http://localhost:5173/)

---

## 🔐 Pre-Seeded Accounts

### Local Testing Accounts

| Role | Email | Password | Workspace Access |
|---|---|---|---|
| **Manager** | `manager@example.com` | `Password123!` | Full team management, task assignment, daily work reviews |
| **Employee** | `rashmi@example.com` | `Password123!` | Employee task workspace, daily work logging, submissions |
| **Clean Test Manager** | `manager@example.com` | `ChangeMe123!` | Local testing manager account |
| **Clean Test Employee** | `rashmi@example.com` | `ChangeMe123!` | Local testing employee account |

---

## ⚙️ Environment Variables Reference

### Backend (`backend/.env`)
| Variable | Default Value | Description |
|---|---|---|
| `DATABASE_URL` | `postgresql+psycopg2://mavryq:mavryq@localhost:5432/mavryq_employee` | PostgreSQL connection string |
| `SECRET_KEY` | `your-secret-key-here` | Secret key used for signing JWT access tokens |
| `ALGORITHM` | `HS256` | JWT cryptographic algorithm |
| `ACCESS_TOKEN_EXPIRE_MINUTES`| `480` | Access token lifespan (8 hours) |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Allowed frontend origins |
| `FRONTEND_URL` | `http://localhost:5173` (local) | Base URL used for action links inside all outgoing emails (`/tasks`, `/manager/tasks`, `/daily-updates`, `/manager/daily-updates`) |
| `SMTP_HOST` | `smtp.gmail.com` | SMTP host for email delivery (e.g. `smtp.gmail.com` or `smtp-relay.brevo.com`) |
| `SMTP_PORT` | `587` | SMTP port (`587` STARTTLS or `465` SSL) |
| `SMTP_TLS` | `true` | Enable STARTTLS when using port `587` |
| `SMTP_USERNAME` | `your-email@gmail.com` | SMTP login username (must match the account that generated the App Password / SMTP key) |
| `SMTP_PASSWORD` | `your-app-password` | 16-character Google App Password (not a Passkey) |
| `EMAILS_FROM_EMAIL` | `your-email@gmail.com` | Verified sender email address shown in the `From:` header |
| `EMAILS_FROM_NAME` | `MAVRYQ` | Display name for system emails |
| `RESEND_API_KEY` | `re_...` | Optional Resend HTTPS API key |
| `BREVO_API_KEY` | `xkeysib-...` / `xsmtpsib-...` | Optional Brevo API key (`xkeysib-...`) or SMTP relay key (`xsmtpsib-...`) |

---

## 🗄 Database Schema & Models

```
┌──────────────┐       ┌────────────────────┐       ┌──────────────────┐
│    users     │──────<│ employee_profiles  │       │      tasks       │
├──────────────┤ 1   1 ├────────────────────┤       ├──────────────────┤
│ id (PK)      │       │ id (PK)            │       │ id (PK)          │
│ email        │       │ user_id (FK)       │       │ title            │
│ hashed_pwd   │       │ job_title          │       │ description      │
│ full_name    │       │ department         │       │ status           │
│ role_id (FK) │       │ hire_date          │       │ priority         │
│ is_active    │       └────────────────────┘       │ assignee_id (FK) │
└──────┬───────┘                                    │ created_by (FK)  │
       │                                            │ due_date         │
       ├───────────────────────────────────────────>│ blocker_note     │
       │ 1                                          └────────┬─────────┘
       │                                                     │ 1
       │         ┌───────────────────┐                       │
       ├────────<│  task_submissions │>──────────────────────┤ *
       │ 1     * ├───────────────────┤                       │
       │         │ id (PK)           │                       │
       │         │ task_id (FK)      │                       │
       │         │ submitted_by (FK) │                       │
       │         │ proof_link        │                       │
       │         │ attachment_url    │                       │
       │         │ notes             │                       │
       │         └───────────────────┘                       │
       │                                                     │
       │         ┌───────────────────┐                       │
       ├────────<│   task_comments   │>──────────────────────┘ *
       │ 1     * ├───────────────────┤
       │         │ id (PK)           │
       │         │ task_id (FK)      │
       │         │ user_id (FK)      │
       │         │ message           │
       │         │ is_manager        │
       │         └───────────────────┘
       │
       │         ┌───────────────────┐
       ├────────<│   daily_updates   │
       │ 1     * ├───────────────────┤
       │         │ id (PK)           │
       │         │ user_id (FK)      │
       │         │ task_id (FK, opt) │
       │         │ date              │
       │         │ description       │
       │         │ status            │
       │         │ manager_feedback  │
       │         │ proof_link        │
       │         │ attachment_url    │
       │         └───────────────────┘
       │
       │         ┌───────────────────┐
       ├────────<│   notifications   │
       │ 1     * ├───────────────────┤
       │         │ id (PK)           │
       │         │ user_id (FK)      │
       │         │ title, message    │
       │         │ is_read, type     │
       │         └───────────────────┘
       │
       │         ┌───────────────────┐
       └────────<│    email_otps     │
         1     * ├───────────────────┤
                 │ id (PK)           │
                 │ email, otp_code   │
                 │ expires_at        │
                 │ is_used           │
                 └───────────────────┘
```

---

## 🔌 API Endpoints Reference

### Authentication (`/api/auth`)
* `POST /api/auth/login` — Authenticates user, validates active status, returns JWT access token.
* `POST /api/auth/register` — Instant 1-click registration with name, email, password, role, department.
* `POST /api/auth/send-otp` — Sends 6-digit OTP code to user's email for password resets.
* `POST /api/auth/forgot-password/reset` — Resets account password using valid OTP.
* `POST /api/auth/change-password` — Updates password for authenticated user.
* `GET  /api/auth/me` — Returns current authenticated user and employee profile.

### Employee Tasks (`/api/tasks`)
* `GET   /api/tasks/me` — Returns assigned tasks for logged-in employee.
* `GET   /api/tasks/me/summary` — KPI summary counts (`total`, `completed`, `pending`, `overdue`).
* `PATCH /api/tasks/me/{id}/status` — Updates task status (`pending`, `in_progress`, `completed`).
* `POST  /api/tasks/me/{id}/submit` — Submits deliverable with proof link and screenshot attachment.
* `GET   /api/tasks/me/{id}/comments` — Retrieves task discussion stream.
* `POST  /api/tasks/me/{id}/comments` — Posts comment, reply, or blocker question to manager.

### Daily Work Logs (`/api/daily-updates`)
* `GET  /api/daily-updates/me` — Returns daily work submissions for logged-in employee.
* `POST /api/daily-updates` — Creates a new date-wise work log.
* `PUT  /api/daily-updates/{id}` — Resubmits or updates an existing work log.
* `POST /api/upload` — Uploads screenshot / PDF attachments (`multipart/form-data`).

### Manager Operations (`/api/manager`) *(Manager Role Required)*
* `GET   /api/manager/tasks` — List all company tasks across all employees.
* `POST  /api/manager/tasks` — Assigns a new task to an active employee.
* `POST  /api/manager/tasks/{id}/reject` — Rejects completed work / requests revision with feedback.
* `GET   /api/manager/tasks/{id}/comments` — Retrieves task comments.
* `POST  /api/manager/tasks/{id}/comments` — Posts manager guidance comment or reply.
* `GET   /api/manager/employees` — Returns team roster with performance metrics and active status.
* `PATCH /api/manager/employees/{id}/status` — Activates or deactivates an employee account.
* `GET   /api/manager/daily-updates` — Returns submission approval queue.
* `POST  /api/manager/daily-updates/{id}/review` — Approves or rejects a daily work log with feedback.

### Notifications (`/api/notifications`)
* `GET   /api/notifications` — Returns user in-app notifications.
* `GET   /api/notifications/unread-count` — Returns unread count badge.
* `PATCH /api/notifications/{id}/read` — Marks a notification as read.
* `PATCH /api/notifications/mark-all-read` — Marks all notifications as read.

---

## 📂 Project Structure Tour

```
WorkOrbit/
├── .vscode/
│   └── settings.json                    # Configured Python interpreter for VS Code
├── backend/
│   ├── alembic/                         # Database migration versions
│   ├── app/
│   │   ├── api/                         # FastAPI route controllers
│   │   │   ├── auth.py                  # Auth, Password routes
│   │   │   ├── tasks.py                 # Task management & comments
│   │   │   ├── daily_updates.py         # Daily work logs
│   │   │   ├── manager.py               # Manager dashboard, tasks, reviews & roster
│   │   │   ├── notifications.py         # In-app notifications
│   │   │   ├── upload.py                # File & screenshot upload handler
│   │   │   └── deps.py                  # FastAPI Dependency Injection (auth, db)
│   │   ├── core/                        # Config, JWT security, password hashing
│   │   ├── database/                    # SQLAlchemy engine & session factory
│   │   ├── models/                      # SQLAlchemy 2.0 ORM entities
│   │   ├── schemas/                     # Pydantic v2 request/response schemas
│   │   ├── services/                    # Email, Reminder scheduler, Notifications
│   │   └── main.py                      # FastAPI application setup & CORS
│   ├── scripts/
│   │   ├── seed_data.py                 # Seed script for demo accounts & tasks
│   │   ├── db_tool.py                   # Terminal database viewer helper
│   │   └── remove_render_user.py        # Safe user removal helper for production/local DB
│   ├── uploads/                         # Stored deliverable screenshots
│   ├── requirements.txt                 # Backend dependencies
│   └── .env                             # Environment & SMTP configuration
│
├── frontend/
│   ├── src/
│   │   ├── components/                  # Reusable UI components
│   │   │   ├── DueDateBadge.tsx         # Smart countdown badges
│   │   │   ├── TaskDiscussionModal.tsx  # Bi-directional chat & review thread
│   │   │   ├── ImageModal.tsx           # Deliverable screenshot lightbox
│   │   │   ├── GlobalSearch.tsx         # Real-time multi-resource search
│   │   │   ├── Header.tsx               # Top navigation bar
│   │   │   ├── Sidebar.tsx              # Workspace sidebar with role navigation
│   │   │   ├── NotificationDropdown.tsx # Notifications flyout
│   │   │   └── ChangePasswordModal.tsx  # In-app password change
│   │   ├── context/                     # AuthContext, ThemeContext
   │   ├── layouts/                     # AppLayout shell with drawer sidebar
│   │   ├── pages/                       # Route pages
│   │   │   ├── Dashboard.tsx            # Employee home view with active/completed tabs
│   │   │   ├── Tasks.tsx                # Employee tasks, submissions & completed view
│   │   │   ├── DailyUpdates.tsx         # Daily work log & attachments
│   │   │   ├── Analytics.tsx            # Task Analytics Hub
│   │   │   ├── Profile.tsx              # Employee Profile & tenure
│   │   │   └── manager/                 # Manager views (Dashboard, Tasks, Reviews, Roster)
│   │   ├── services/                    # api.ts (Typed fetch client)
│   │   ├── styles/                      # tokens.css, global.css, dashboard-ui.css
│   │   └── utils/                       # navigation.ts, linkFormatter.ts, date.ts
│   ├── package.json
│   └── vite.config.ts
│
└── README.md
```

---

## 🎨 Design System & Theme Engine

The application uses **Vanilla CSS** with design tokens defined in `frontend/src/styles/tokens.css`:
* **Brand Palette:** Deep Slate Navy (`#1E293B` / `#0F172A`) paired with Soft Steel Blue (`#4F6F9F`).
* **Dark Mode:** Driven by `[data-theme="dark"]` attribute on `<html>`, utilizing semantic CSS variables (`var(--color-surface)`, `var(--color-text-primary)`, `var(--color-border)`).
* **Typography:** Manrope (Headings & Metrics), Inter (Body & UI), IBM Plex Mono (Codes & IDs).

---

## 📧 Email Notifications & Setup

All outgoing emails are dispatched by `backend/app/services/email.py` using the following provider priority (stops at the first provider that succeeds):
1. **Brevo** (`BREVO_API_KEY` — SMTP relay via `smtp-relay.brevo.com:587` if prefixed with `xsmtpsib-`, or HTTPS REST API if prefixed with `xkeysib-`)
2. **Resend** (`RESEND_API_KEY` — HTTPS REST API)
3. **Direct SMTP** (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_TLS`)

### Task Lifecycle Email Coverage
| Event | Recipient | Includes Due Date | Target Link |
|---|---|---|---|
| Task Assigned (`POST /api/manager/tasks`) | Employee | Yes | `{FRONTEND_URL}/tasks` |
| Task Assignment Confirmation (`POST /api/manager/tasks`) | Manager (assigner) | Yes | `{FRONTEND_URL}/manager/tasks` |
| Task Completed / Submitted (`PATCH /api/tasks/me/{id}/status`, `POST /api/tasks/me/{id}/submit`) | Manager | Yes | `{FRONTEND_URL}/manager/tasks` |
| Daily Update Submitted (`POST /api/daily-updates`) | Manager | — | `{FRONTEND_URL}/manager/daily-updates` |
| Daily Update Reviewed (`POST /api/manager/daily-updates/{id}/review`) | Employee | — | `{FRONTEND_URL}/daily-updates` |

> **Gmail vs. Brevo tip:** When sending from a `@gmail.com` address without a custom domain, **Gmail SMTP** with a 16-character Google App Password passes DKIM/DMARC cleanly (lands in **Inbox** instead of Spam and saves a copy in **Sent Mail**). On Render, use a custom domain with **Brevo** or **Resend** HTTPS API keys if outbound SMTP ports are restricted. Never commit real credentials or App Passwords to `.env.example` or git.

---

## 📝 Recent Updates

* **Dynamic Email Links (`FRONTEND_URL`):** Replaced all hardcoded legacy Render frontend link defaults in `backend/app/services/email.py` (`send_task_assigned_email`, `send_daily_update_submitted_email`, `send_task_completed_email`, and `send_daily_update_reviewed_email`) so every email link is driven by `settings.frontend_url`.
* **Manager Task Assignment Confirmation Email:** Added `send_task_assigned_confirmation_email()` in `backend/app/services/email.py` and wired it into `POST /api/manager/tasks` (`backend/app/api/manager.py`) so the assigning manager receives a confirmation email with assignee details and due date (when assigning to another user).
* **Due Date in Task Completion Emails:** Added `due_date_str` to `send_task_completed_email()` (`backend/app/services/email.py`) and passed formatted task due dates (or `No Due Date`) from both `update_my_task_status` and `submit_my_task` in `backend/app/api/tasks.py`.
* **Email Formatting Fix:** Removed the stray `# pyrefly: ignore [parse-error]` line accidentally embedded inside the plain-text body of `send_task_assigned_email()`.
* **Local Gmail SMTP Setup:** Configured local `backend/.env` with `FRONTEND_URL=http://localhost:5173`, `EMAILS_FROM_EMAIL`, and direct Gmail SMTP authentication (`smtp.gmail.com:587`, STARTTLS) verified with `235 2.7.0 Accepted`.

---

## 🧪 Troubleshooting & Verification

```bash
# Frontend type check & production build
cd frontend
npm run build

# Backend startup check
cd backend
./venv/bin/python -c "from app.main import app; print('Backend loaded successfully!')"

# Free ports 8000 / 5173 if you see "[Errno 48] Address already in use"
lsof -ti :8000 -ti :5173 | xargs kill
```

* **`bad interpreter` when running `./venv/bin/uvicorn` or `./venv/bin/alembic`:** Run via `./venv/bin/python -m uvicorn ...` and `./venv/bin/python -m alembic ...` instead, which avoids stale absolute paths inside venv wrapper scripts after moving/renaming the project folder.
* **Gmail SMTP `535 5.7.8 Username and Password not accepted`:** Confirm the 16-character **App Password** (not a Passkey) was generated inside the exact same Google account set in `SMTP_USERNAME`. When signed into multiple accounts in Chrome, use the matching `/u/<index>/apppasswords` URL.
* **Changes to `backend/.env` not taking effect:** Uvicorn `--reload` watches Python files, not `.env` — stop (`Ctrl+C`) and restart the backend after editing `.env`.
