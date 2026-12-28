/**
 * Shared application-wide types.
 */

import type { LucideIcon } from 'lucide-react'

/** A single entry in the sidebar navigation. */
export interface NavItem {
  /** Unique key, also used to derive the route path. */
  id: string
  /** Label shown to the user. */
  label: string
  /** Route path, e.g. "/tasks". */
  path: string
  /** Icon component rendered next to the label. */
  icon: LucideIcon
}

/** Response contract for GET /api/health. */
export interface HealthCheckResponse {
  status: string
  application: string
}

/** Lightweight request state used by hooks before real data fetching exists. */
export type RequestState = 'idle' | 'loading' | 'success' | 'error'

// ---------------------------------------------------------------------------
// Auth / User (Milestone 3)
// ---------------------------------------------------------------------------

export type Role = 'employee' | 'manager'

export interface EmployeeProfile {
  department: string | null
  job_title: string | null
  hire_date: string | null
  manager_id: number | null
}

export interface User {
  id: number
  email: string
  full_name: string
  avatar_url?: string | null
  phone_number?: string | null
  role: Role
  employee_profile: EmployeeProfile | null
}

export interface LoginRequest {
  email: string
  password: string
}

export interface SendOTPRequest {
  email: string
}

export interface SendOTPResponse {
  message: string
  dev_otp?: string | null
}

export interface RegisterRequest {
  full_name: string
  email: string
  password: string
  otp?: string
  role: Role
  department?: string | null
  job_title?: string | null
}

export interface AuthResponse {
  access_token: string
  token_type: string
  user: User
}


// ---------------------------------------------------------------------------
// Tasks
// ---------------------------------------------------------------------------

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent'
export type TaskStatus = 'pending' | 'in_progress' | 'completed'

export interface TaskSubmission {
  id: number
  task_id: number
  task_title: string
  employee_name: string
  notes: string | null
  attachment_url?: string | null
  proof_link?: string | null
  submitted_at: string
}

export interface TaskComment {
  id: number
  task_id: number
  user_id: number
  user_name: string
  user_role: string
  message: string
  is_manager: boolean
  created_at: string
}

export interface TaskCommentCreatePayload {
  message: string
  is_blocker?: boolean
}

export interface TaskRejectPayload {
  feedback: string
}

export interface Task {
  id: number
  title: string
  description: string | null
  priority: TaskPriority
  status: TaskStatus
  assigned_date: string
  due_date: string | null
  blocker_note: string | null
  is_overdue: boolean
  assignee: {
    id: number
    full_name: string
  }
  latest_submission?: TaskSubmission | null
  comments_count?: number
}

export interface TaskSummary {
  total: number
  pending: number
  in_progress: number
  completed: number
  overdue: number
  upcoming_7_days: number
  completion_rate: number
}

export interface TeamTaskFilters {
  employee_id?: number
  status?: TaskStatus
  priority?: TaskPriority
  due_before?: string
  due_after?: string
  overdue_only?: boolean
}

/** Manager-only task creation payload — see POST /manager/tasks. */
export interface TaskCreatePayload {
  title: string
  description?: string | null
  priority: TaskPriority
  status?: TaskStatus
  assigned_date: string
  due_date?: string | null
  assignee_id: number
  blocker_note?: string | null
}

// ---------------------------------------------------------------------------
// Uploads
// ---------------------------------------------------------------------------

export interface UploadResponse {
  file_url: string
  filename: string
  size: number
  content_type?: string
}

// ---------------------------------------------------------------------------
// Manager
// ---------------------------------------------------------------------------

export interface ManagerOverview {
  total_employees: number
  total_tasks: number
  completed_tasks: number
  pending_tasks: number
  in_progress_tasks: number
  overdue_tasks: number
  team_completion_rate: number
}

export interface EmployeeRosterEntry {
  id: number
  full_name: string
  email: string
  department: string | null
  job_title: string | null
  is_active: boolean
  total_tasks: number
  completed_tasks: number
  pending_tasks: number
  in_progress_tasks: number
  overdue_tasks: number
  completion_rate: number
}

export interface FallingBehindEntry {
  employee_id: number
  employee_name: string
  overdue_count: number
}

export interface OverdueTaskEntry {
  task_id: number
  title: string
  employee_name: string
  due_date: string
  days_overdue: number
  priority: TaskPriority
}

export interface WorkloadEntry {
  employee_id: number
  employee_name: string
  open_task_count: number
  above_team_average: boolean
}

export interface BlockerEntry {
  task_id: number
  title: string
  employee_name: string
  blocker_note: string
}

export interface ManagerAnalytics {
  falling_behind: FallingBehindEntry[]
  frequently_delayed: OverdueTaskEntry[]
  workload: WorkloadEntry[]
  blockers: BlockerEntry[]
  overall_completion_rate: number
  total_tasks?: number
}

// ---------------------------------------------------------------------------
// Daily Updates (Work Logs & Approvals)
// ---------------------------------------------------------------------------

export type DailyUpdateStatus = 'pending' | 'approved' | 'rejected'

export interface DailyUpdate {
  id: number
  user_id: number
  employee_name: string
  employee_email: string | null
  task_id: number | null
  task_title: string | null
  date: string
  description: string
  hours_spent: number | null
  attachment_url?: string | null
  proof_link?: string | null
  status: DailyUpdateStatus
  manager_feedback: string | null
  reviewed_by_id: number | null
  reviewer_name: string | null
  reviewed_at: string | null
  created_at: string
  updated_at: string
}

export interface DailyUpdateCreatePayload {
  date: string
  task_id?: number | null
  description: string
  hours_spent?: number | null
  attachment_url?: string | null
  proof_link?: string | null
}

export interface DailyUpdateUpdatePayload {
  task_id?: number | null
  description: string
  hours_spent?: number | null
  attachment_url?: string | null
  proof_link?: string | null
}

export interface DailyUpdateReviewPayload {
  status: 'approved' | 'rejected'
  manager_feedback?: string | null
}

export interface DailyUpdateSummary {
  total: number
  pending: number
  approved: number
  rejected: number
}

export interface DailyUpdateFilters {
  employee_id?: number
  task_id?: number
  status?: DailyUpdateStatus
  date?: string
  start_date?: string
  end_date?: string
}

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------

export type NotificationType =
  | 'task_assigned'
  | 'task_deadline'
  | 'task_overdue'
  | 'update_approved'
  | 'update_rejected'
  | 'update_submitted'
  | 'task_submitted'
  | 'task_comment'
  | 'task_revision_requested'
  | 'general'


export interface AppNotification {
  id: number
  user_id: number
  title: string
  message: string
  type: NotificationType
  link_url: string | null
  is_read: boolean
  created_at: string
}


export interface NotificationUnreadCount {
  unread_count: number
}

// ---------------------------------------------------------------------------
// Password Management
// ---------------------------------------------------------------------------

export interface ResetPasswordRequest {
  email: string
  otp: string
  new_password: string
}

export interface ChangePasswordRequest {
  old_password: string
  new_password: string
}

export interface MessageResponse {
  message: string
  dev_otp?: string | null
}




