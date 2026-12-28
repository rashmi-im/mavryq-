import { useCallback, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ListChecks,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Calendar,
  CalendarPlus,
  Send,
  FileCheck,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useAsync } from '@/hooks/useAsync'
import { AsyncState } from '@/components/AsyncState'
import { StatusBadge } from '@/components/StatusBadge'
import { PriorityBadge } from '@/components/PriorityBadge'
import { DueDateBadge } from '@/components/DueDateBadge'
import { getMyTaskSummary, getMyTasks, getMyDailyUpdates } from '@/services/api'
import { formatDate } from '@/utils/date'
import type { TaskStatus } from '@/types'
import './Dashboard.css'

function getGreeting(): { text: string; icon: string } {
  const hour = new Date().getHours()
  if (hour >= 5 && hour < 12) {
    return { text: 'Good Morning', icon: '☀️' }
  } else if (hour >= 12 && hour < 17) {
    return { text: 'Good Afternoon', icon: '🌤️' }
  } else if (hour >= 17 && hour < 22) {
    return { text: 'Good Evening', icon: '🌆' }
  } else {
    return { text: 'Good Night', icon: '🌙' }
  }
}

function toTitleCase(name: string): string {
  if (!name) return ''
  return name
    .trim()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ')
}

export function Dashboard() {
  const { user } = useAuth()

  const [taskTab, setTaskTab] = useState<'active' | 'completed'>('active')

  const fetchSummary = useCallback(() => getMyTaskSummary(), [])
  const fetchTasks = useCallback(() => getMyTasks(), [])
  const fetchRecentUpdates = useCallback(() => getMyDailyUpdates({}), [])

  const summary = useAsync(fetchSummary)
  const tasks = useAsync(fetchTasks)
  const updates = useAsync(fetchRecentUpdates)

  const activeTasks = useMemo(
    () => (tasks.data ?? []).filter((t) => t.status !== 'completed'),
    [tasks.data]
  )
  const completedTasks = useMemo(
    () => (tasks.data ?? []).filter((t) => t.status === 'completed'),
    [tasks.data]
  )
  const displayedTasks = taskTab === 'active' ? activeTasks : completedTasks

  const greeting = useMemo(() => getGreeting(), [])
  const formattedName = user?.full_name ? toTitleCase(user.full_name) : 'Team Member'

  return (
    <div className="simple-dash">
      {/* Spacious Welcome Header */}
      <div className="simple-dash__hero">
        <div className="simple-dash__hero-text">
          <span className="simple-dash__greeting-pill">
            {greeting.icon} {greeting.text}
          </span>
          <h1 className="simple-dash__title">
            Welcome back, {formattedName}
          </h1>
          <p className="simple-dash__subtitle">
            Here is a clear overview of your assigned tasks and work logs.
          </p>
        </div>

        <div className="simple-dash__hero-actions">
          <Link to="/tasks" className="btn-simple btn-simple--primary">
            <ListChecks size={16} />
            <span>My Tasks ({activeTasks.length})</span>
          </Link>
          <Link to="/daily-updates" className="btn-simple btn-simple--outline">
            <CalendarPlus size={16} />
            <span>Log Daily Update</span>
          </Link>
        </div>
      </div>

      {/* 3 Clear, Big KPI Cards (Clickable) */}
      <div className="simple-dash__kpis">
        <Link
          to="/tasks?status=all"
          className="simple-kpi-card simple-kpi-card--active simple-kpi-card--clickable"
          title="Click to view all active tasks"
        >
          <div className="simple-kpi-card__top">
            <span className="simple-kpi-card__label">Active Tasks</span>
            <div className="simple-kpi-card__icon simple-kpi-card__icon--active">
              <ListChecks size={18} />
            </div>
          </div>
          <div className="simple-kpi-card__val">
            {(summary.data?.in_progress ?? 0) + (summary.data?.pending ?? 0)}
          </div>
          <div className="simple-kpi-card__hint">
            {summary.data?.in_progress ?? 0} in progress · {summary.data?.pending ?? 0} pending
          </div>
        </Link>

        <Link
          to="/tasks?status=completed"
          className="simple-kpi-card simple-kpi-card--completed simple-kpi-card--clickable"
          title="Click to view all completed tasks"
        >
          <div className="simple-kpi-card__top">
            <span className="simple-kpi-card__label">Completed Work</span>
            <div className="simple-kpi-card__icon simple-kpi-card__icon--completed">
              <CheckCircle2 size={18} />
            </div>
          </div>
          <div className="simple-kpi-card__val">{summary.data?.completed ?? 0}</div>
          <div className="simple-kpi-card__hint">Milestones achieved</div>
        </Link>

        <Link
          to="/tasks?status=overdue"
          className="simple-kpi-card simple-kpi-card--overdue simple-kpi-card--clickable"
          title="Click to view overdue tasks"
        >
          <div className="simple-kpi-card__top">
            <span className="simple-kpi-card__label">Overdue Deadlines</span>
            <div className="simple-kpi-card__icon simple-kpi-card__icon--overdue">
              <AlertTriangle size={18} />
            </div>
          </div>
          <div className="simple-kpi-card__val">{summary.data?.overdue ?? 0}</div>
          <div className="simple-kpi-card__hint">
            {summary.data?.overdue ? 'Needs attention' : 'All deadlines on track'}
          </div>
        </Link>
      </div>

      {/* Main Section: Assigned Tasks with Active/Completed Tabs */}
      <section className="simple-dash__section">
        <div className="simple-dash__section-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
              <h2 className="simple-dash__section-title">Your Assigned Tasks</h2>
              <div className="simple-dash__tabs">
                <button
                  type="button"
                  className={`simple-dash__tab ${taskTab === 'active' ? 'simple-dash__tab--active' : ''}`}
                  onClick={() => setTaskTab('active')}
                >
                  Active ({activeTasks.length})
                </button>
                <button
                  type="button"
                  className={`simple-dash__tab ${taskTab === 'completed' ? 'simple-dash__tab--active' : ''}`}
                  onClick={() => setTaskTab('completed')}
                >
                  Completed ({completedTasks.length})
                </button>
              </div>
            </div>
            <p className="simple-dash__section-sub">
              {taskTab === 'active'
                ? 'Tasks assigned to you by your manager. Click to submit completed deliverables.'
                : 'Tasks and deliverables you have successfully finished and submitted.'}
            </p>
          </div>

          <Link
            to={taskTab === 'active' ? '/tasks' : '/tasks?status=completed'}
            className="simple-dash__section-link"
          >
            View All ({displayedTasks.length}) <ArrowRight size={14} />
          </Link>
        </div>

        <AsyncState
          status={tasks.status}
          error={tasks.error}
          isEmpty={displayedTasks.length === 0}
          emptyTitle={taskTab === 'active' ? 'No pending tasks' : 'No completed tasks yet'}
          emptyDescription={
            taskTab === 'active'
              ? 'Great job! You have completed all your assigned tasks.'
              : 'Tasks you complete and submit will show up here.'
          }
        >
          <div className="simple-tasks-grid">
            {displayedTasks.slice(0, 4).map((task) => (
              <div className="simple-task-card" key={task.id}>
                <div className="simple-task-card__main">
                  <div className="simple-task-card__top">
                    <h3 className="simple-task-card__title">{task.title}</h3>
                    <div className="simple-task-card__badges">
                      <PriorityBadge priority={task.priority} />
                      <StatusBadge status={task.status} isOverdue={task.is_overdue} />
                      <DueDateBadge dueDate={task.due_date} status={task.status} />
                    </div>
                  </div>

                  {task.description && (
                    <p className="simple-task-card__desc">{task.description}</p>
                  )}
                </div>

                <div className="simple-task-card__footer">
                  <span className="simple-task-card__assigned">
                    Assigned {formatDate(task.assigned_date)}
                  </span>

                  <div className="simple-task-card__actions">
                    {task.status !== 'completed' ? (
                      <>
                        <Link
                          to={`/daily-updates?taskId=${task.id}`}
                          className="simple-btn-secondary"
                        >
                          <CalendarPlus size={13} />
                          <span>Log Daily Work</span>
                        </Link>
                        <Link
                          to="/tasks"
                          className="simple-btn-primary"
                        >
                          <Send size={13} />
                          <span>Submit Completed Work</span>
                        </Link>
                      </>
                    ) : (
                      <>
                        <span style={{ fontSize: '0.78rem', color: 'var(--color-success)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <CheckCircle2 size={13} /> Completed
                        </span>
                        <Link
                          to="/tasks?status=completed"
                          className="simple-btn-secondary"
                        >
                          <FileCheck size={13} />
                          <span>View Details</span>
                        </Link>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </AsyncState>
      </section>

      {/* Secondary Section: Recent Work Log History */}
      <section className="simple-dash__section">
        <div className="simple-dash__section-header">
          <div>
            <h2 className="simple-dash__section-title">Recent Work Logs</h2>
            <p className="simple-dash__section-sub">
              Your recent date-wise updates and manager approval remarks.
            </p>
          </div>

          <Link to="/daily-updates" className="simple-dash__section-link">
            All Logs <ArrowRight size={14} />
          </Link>
        </div>

        <AsyncState
          status={updates.status}
          error={updates.error}
          isEmpty={(updates.data ?? []).length === 0}
          emptyTitle="No daily logs yet"
          emptyDescription="Start logging your daily work to build your performance track record."
        >
          <div className="simple-logs-list">
            {(updates.data ?? []).slice(0, 3).map((log) => (
              <div className="simple-log-item" key={log.id}>
                <div className="simple-log-item__header">
                  <div className="simple-log-item__date-wrap">
                    <Calendar size={14} className="text-muted" />
                    <span className="simple-log-item__date">{formatDate(log.date)}</span>
                  </div>

                  <StatusBadge status={log.status as unknown as TaskStatus} />
                </div>

                <p className="simple-log-item__desc">{log.description}</p>

                {log.status === 'rejected' && log.manager_feedback && (
                  <div className="simple-log-feedback simple-log-feedback--rejected">
                    <strong>Manager Note:</strong> “{log.manager_feedback}”
                  </div>
                )}

                {log.status === 'approved' && log.manager_feedback && (
                  <div className="simple-log-feedback simple-log-feedback--approved">
                    <strong>Manager Note:</strong> “{log.manager_feedback}”
                  </div>
                )}
              </div>
            ))}
          </div>
        </AsyncState>
      </section>
    </div>
  )
}
