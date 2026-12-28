import { AlertCircle, Clock, Calendar, CheckCircle2 } from 'lucide-react'
import { formatDate } from '@/utils/date'
import type { TaskStatus } from '@/types'
import './DueDateBadge.css'

interface DueDateBadgeProps {
  dueDate: string | null | undefined
  status?: TaskStatus
  showDateSubtext?: boolean
}

export function DueDateBadge({ dueDate, status, showDateSubtext = true }: DueDateBadgeProps) {
  if (!dueDate) {
    return <span className="due-badge due-badge--none">No due date</span>
  }

  if (status === 'completed') {
    return (
      <span className="due-badge due-badge--completed" title={`Due: ${formatDate(dueDate)}`}>
        <CheckCircle2 size={12} />
        <span>Done ({formatDate(dueDate)})</span>
      </span>
    )
  }

  // Parse YYYY-MM-DD
  const [year, month, day] = dueDate.split('-').map(Number)
  const due = new Date(year, month - 1, day)
  
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  due.setHours(0, 0, 0, 0)

  const diffTime = due.getTime() - today.getTime()
  const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24))

  if (diffDays < 0) {
    const daysAgo = Math.abs(diffDays)
    return (
      <span
        className="due-badge due-badge--overdue"
        title={`Overdue since ${formatDate(dueDate)}`}
      >
        <AlertCircle size={12} />
        <span>Overdue by {daysAgo} {daysAgo === 1 ? 'day' : 'days'}</span>
      </span>
    )
  }

  if (diffDays === 0) {
    return (
      <span className="due-badge due-badge--today" title="Deadline is today">
        <span className="due-badge-dot due-badge-dot--today" />
        <span>Due Today</span>
      </span>
    )
  }

  if (diffDays === 1) {
    return (
      <span className="due-badge due-badge--tomorrow" title={`Due tomorrow (${formatDate(dueDate)})`}>
        <Clock size={12} />
        <span>Due Tomorrow</span>
      </span>
    )
  }

  if (diffDays <= 3) {
    return (
      <span className="due-badge due-badge--upcoming" title={`Due on ${formatDate(dueDate)}`}>
        <Clock size={12} />
        <span>Due in {diffDays} days</span>
      </span>
    )
  }

  return (
    <span className="due-badge due-badge--future" title={`Due: ${formatDate(dueDate)}`}>
      <Calendar size={12} />
      <span>
        {showDateSubtext ? `Due ${formatDate(dueDate)} (${diffDays}d)` : `Due in ${diffDays}d`}
      </span>
    </span>
  )
}
