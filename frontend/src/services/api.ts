import { API_BASE_URL } from '@/utils/constants'
import { tokenStorage } from '@/utils/tokenStorage'
import type {
  AppNotification,
  AuthResponse,
  ChangePasswordRequest,
  DailyUpdate,
  DailyUpdateCreatePayload,
  DailyUpdateFilters,
  DailyUpdateReviewPayload,
  DailyUpdateSummary,
  DailyUpdateUpdatePayload,
  EmployeeRosterEntry,
  HealthCheckResponse,
  LoginRequest,
  ManagerAnalytics,
  ManagerOverview,
  MessageResponse,
  NotificationUnreadCount,
  RegisterRequest,
  ResetPasswordRequest,
  SendOTPRequest,
  SendOTPResponse,
  Task,
  TaskComment,
  TaskCommentCreatePayload,
  TaskCreatePayload,
  TaskRejectPayload,
  TaskStatus,
  TaskSummary,
  TeamTaskFilters,
  UploadResponse,
  User,
} from '@/types'




export class ApiError extends Error {


  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

/**
 * Called whenever a request comes back 401 (missing/expired/invalid token).
 * AuthContext registers a handler here so a stale session anywhere in the
 * app clears itself and bounces to /login, instead of every call site
 * having to special-case 401 individually.
 */
let unauthorizedHandler: (() => void) | null = null
export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler
}

/**
 * Minimal typed fetch wrapper. Every service function funnels through this
 * so that error handling, base URL resolution, auth headers, and JSON
 * parsing stay consistent across the whole API surface.
 */
async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = tokenStorage.get()

  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
    ...init,
  })

  if (response.status === 401) {
    unauthorizedHandler?.()
  }

  if (!response.ok) {
    let detail = `Request to ${path} failed with status ${response.status}`
    try {
      const body = (await response.json()) as {
        detail?: string | { msg?: string; loc?: (string | number)[] }[]
      }
      if (typeof body?.detail === 'string') {
        detail = body.detail
      } else if (Array.isArray(body?.detail)) {
        // FastAPI's built-in validation errors (422) return `detail` as an
        // array of {loc, msg, type} objects rather than a plain string.
        // Join their messages instead of letting them stringify to
        // "[object Object]".
        detail = body.detail
          .map((e) => e?.msg)
          .filter(Boolean)
          .join('; ') || detail
      }
    } catch {
      // response wasn't JSON — fall back to the generic message above
    }
    throw new ApiError(detail, response.status)
  }

  if (response.status === 204) {
    return undefined as T
  }

  return response.json() as Promise<T>
}

function buildQuery(params: Record<string, unknown> | object): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value))
  }
  const qs = search.toString()
  return qs ? `?${qs}` : ''
}


/** Calls the backend health-check endpoint. */
export function getHealth(): Promise<HealthCheckResponse> {
  return request<HealthCheckResponse>('/health')
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

export function login(payload: LoginRequest): Promise<AuthResponse> {
  return request<AuthResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function sendOTP(payload: SendOTPRequest): Promise<SendOTPResponse> {
  return request<SendOTPResponse>('/auth/send-otp', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function register(payload: RegisterRequest): Promise<AuthResponse> {
  return request<AuthResponse>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function getMe(): Promise<User> {
  return request<User>('/auth/me')
}

export interface UpdateProfilePayload {
  full_name?: string
  phone_number?: string
  avatar_url?: string
  department?: string
  job_title?: string
}

export function updateMyProfile(payload: UpdateProfilePayload): Promise<User> {
  return request<User>('/auth/me', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export function sendForgotPasswordOTP(payload: SendOTPRequest): Promise<SendOTPResponse> {
  return request<SendOTPResponse>('/auth/forgot-password/send-otp', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function resetPassword(payload: ResetPasswordRequest): Promise<MessageResponse> {
  return request<MessageResponse>('/auth/forgot-password/reset', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function changePassword(payload: ChangePasswordRequest): Promise<MessageResponse> {
  return request<MessageResponse>('/auth/change-password', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}



// ---------------------------------------------------------------------------
// Uploads
// ---------------------------------------------------------------------------

export async function uploadFile(file: File): Promise<UploadResponse> {
  const token = tokenStorage.get()
  const formData = new FormData()
  formData.append('file', file)

  const response = await fetch(`${API_BASE_URL}/upload`, {
    method: 'POST',
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: formData,
  })

  if (response.status === 401) {
    unauthorizedHandler?.()
  }

  if (!response.ok) {
    let detail = `Failed to upload file.`
    try {
      const body = (await response.json()) as { detail?: string }
      if (typeof body?.detail === 'string') detail = body.detail
    } catch {
      // ignore
    }
    throw new ApiError(detail, response.status)
  }

  return response.json() as Promise<UploadResponse>
}

// ---------------------------------------------------------------------------
// Employee: my tasks
// ---------------------------------------------------------------------------

export function getMyTasks(status?: TaskStatus): Promise<Task[]> {
  return request<Task[]>(`/tasks/me${buildQuery({ status })}`)
}

export function getMyTaskSummary(): Promise<TaskSummary> {
  return request<TaskSummary>('/tasks/me/summary')
}

export function getMyRecentActivity(limit = 5): Promise<Task[]> {
  return request<Task[]>(`/tasks/me/recent-activity${buildQuery({ limit })}`)
}

export function updateMyTaskStatus(taskId: number, status: TaskStatus): Promise<Task> {
  return request<Task>(`/tasks/me/${taskId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  })
}

export interface SubmitTaskPayload {
  notes?: string | null
  attachment_url?: string | null
  proof_link?: string | null
}

/**
 * "Submit completed work" — distinct from updateMyTaskStatus: hits
 * POST /tasks/me/{id}/submit, which records a TaskSubmission (with
 * optional notes, screenshot attachment, and deliverable link) and marks the task completed.
 */
export function submitMyTask(
  taskId: number,
  payload: SubmitTaskPayload | string = {},
): Promise<Task> {
  const body =
    typeof payload === 'string'
      ? { notes: payload || null, attachment_url: null, proof_link: null }
      : {
          notes: payload.notes || null,
          attachment_url: payload.attachment_url || null,
          proof_link: payload.proof_link || null,
        }

  return request<Task>(`/tasks/me/${taskId}/submit`, {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

// ---------------------------------------------------------------------------
// Manager
// ---------------------------------------------------------------------------

export function getManagerOverview(): Promise<ManagerOverview> {
  return request<ManagerOverview>('/manager/overview')
}

export function getEmployeeRoster(): Promise<EmployeeRosterEntry[]> {
  return request<EmployeeRosterEntry[]>('/manager/employees')
}

export function updateEmployeeStatus(
  employeeId: number,
  isActive: boolean,
): Promise<EmployeeRosterEntry> {
  return request<EmployeeRosterEntry>(`/manager/employees/${employeeId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ is_active: isActive }),
  })
}

export function getTeamTasks(filters: TeamTaskFilters = {}): Promise<Task[]> {
  return request<Task[]>(`/manager/tasks${buildQuery(filters)}`)
}

export function getManagerAnalytics(): Promise<ManagerAnalytics> {
  return request<ManagerAnalytics>('/manager/analytics')
}

export function getManagerReports(): Promise<ManagerOverview> {
  return request<ManagerOverview>('/manager/reports')
}

/** Manager-only: create and assign a new task to an existing employee. */
export function createTask(payload: TaskCreatePayload): Promise<Task> {
  return request<Task>('/manager/tasks', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

// ---------------------------------------------------------------------------
// Employee: Daily Updates (Work Logs)
// ---------------------------------------------------------------------------

export function getMyDailyUpdates(filters: DailyUpdateFilters = {}): Promise<DailyUpdate[]> {
  return request<DailyUpdate[]>(`/daily-updates/me${buildQuery(filters)}`)
}

export function getMyDailyUpdatesSummary(): Promise<DailyUpdateSummary> {
  return request<DailyUpdateSummary>('/daily-updates/me/summary')
}

export function createDailyUpdate(payload: DailyUpdateCreatePayload): Promise<DailyUpdate> {
  return request<DailyUpdate>('/daily-updates/me', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function updateDailyUpdate(
  id: number,
  payload: DailyUpdateUpdatePayload,
): Promise<DailyUpdate> {
  return request<DailyUpdate>(`/daily-updates/me/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
}

// ---------------------------------------------------------------------------
// Manager: Daily Updates Review & Approvals
// ---------------------------------------------------------------------------

export function getManagerDailyUpdates(filters: DailyUpdateFilters = {}): Promise<DailyUpdate[]> {
  return request<DailyUpdate[]>(`/manager/daily-updates${buildQuery(filters)}`)
}

export function getManagerDailyUpdatesSummary(): Promise<DailyUpdateSummary> {
  return request<DailyUpdateSummary>('/manager/daily-updates/summary')
}

export function reviewDailyUpdate(
  id: number,
  payload: DailyUpdateReviewPayload,
): Promise<DailyUpdate> {
  return request<DailyUpdate>(`/manager/daily-updates/${id}/review`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function sendTaskDeadlineReminder(taskId: number): Promise<{ success: boolean; message: string }> {
  return request<{ success: boolean; message: string }>(`/manager/tasks/${taskId}/remind`, {
    method: 'POST',
  })
}

// ---------------------------------------------------------------------------
// Task Discussions & Comments
// ---------------------------------------------------------------------------

export function getMyTaskComments(taskId: number): Promise<TaskComment[]> {
  return request<TaskComment[]>(`/tasks/me/${taskId}/comments`)
}

export function postMyTaskComment(
  taskId: number,
  payload: TaskCommentCreatePayload,
): Promise<TaskComment> {
  return request<TaskComment>(`/tasks/me/${taskId}/comments`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function getManagerTaskComments(taskId: number): Promise<TaskComment[]> {
  return request<TaskComment[]>(`/manager/tasks/${taskId}/comments`)
}

export function postManagerTaskComment(
  taskId: number,
  payload: TaskCommentCreatePayload,
): Promise<TaskComment> {
  return request<TaskComment>(`/manager/tasks/${taskId}/comments`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function rejectManagerTask(
  taskId: number,
  payload: TaskRejectPayload,
): Promise<Task> {
  return request<Task>(`/manager/tasks/${taskId}/reject`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}


// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------

export function getNotifications(unreadOnly = false): Promise<AppNotification[]> {
  return request<AppNotification[]>(`/notifications${buildQuery({ unread_only: unreadOnly || undefined })}`)
}

export function getUnreadNotificationCount(): Promise<NotificationUnreadCount> {
  return request<NotificationUnreadCount>('/notifications/unread-count')
}

export function markNotificationAsRead(id: number): Promise<AppNotification> {
  return request<AppNotification>(`/notifications/${id}/read`, {
    method: 'PATCH',
  })
}

export function markAllNotificationsAsRead(): Promise<{ marked_read: number }> {
  return request<{ marked_read: number }>('/notifications/mark-all-read', {
    method: 'POST',
  })
}

export function deleteNotification(id: number): Promise<void> {
  return request<void>(`/notifications/${id}`, {
    method: 'DELETE',
  })
}


