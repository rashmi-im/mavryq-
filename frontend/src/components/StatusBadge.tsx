import type { TaskStatus } from '@/types'

interface StatusBadgeProps {
  status: TaskStatus
  isOverdue?: boolean
}

const STATUS_LABELS: Record<TaskStatus, string> = {
  pending: 'Pending',
  in_progress: 'In Progress',
  completed: 'Completed',
}

/**
 * Overdue is shown as its own visual state (not just a red "pending") since
 * it's a due-date computation, not a stored status — see Task.is_overdue on
 * the backend.
 */
export function StatusBadge({ status, isOverdue }: StatusBadgeProps) {
  if (isOverdue && status !== 'completed') {
    return <span className="badge badge--overdue">Overdue</span>
  }
  return <span className={`badge badge--${status}`}>{STATUS_LABELS[status]}</span>
}
