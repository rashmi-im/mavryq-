import type { TaskPriority } from '@/types'

interface PriorityBadgeProps {
  priority: TaskPriority
}

const PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  urgent: 'Urgent',
}

export function PriorityBadge({ priority }: PriorityBadgeProps) {
  return <span className={`badge badge--priority-${priority}`}>{PRIORITY_LABELS[priority]}</span>
}
