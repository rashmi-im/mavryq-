import { useCallback, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  TrendingUp,
  CheckCircle2,
  Clock,
  Calendar,
  ArrowUpRight,
  Target,
  MessageSquareQuote,
  ListChecks,
} from 'lucide-react'
import { useAsync } from '@/hooks/useAsync'
import { AsyncState } from '@/components/AsyncState'
import { getMyTaskSummary, getMyTasks, getMyDailyUpdates } from '@/services/api'
import { formatDate } from '@/utils/date'
import './Analytics.css'

export function Analytics() {
  const fetchSummary = useCallback(() => getMyTaskSummary(), [])
  const fetchTasks = useCallback(() => getMyTasks(), [])
  const fetchUpdates = useCallback(() => getMyDailyUpdates({}), [])

  const summary = useAsync(fetchSummary)
  const tasks = useAsync(fetchTasks)
  const updates = useAsync(fetchUpdates)

  // Calculations
  const allTasks = tasks.data ?? []
  const allLogs = updates.data ?? []

  const totalTasks = summary.data?.total ?? allTasks.length
  const completedTasks = summary.data?.completed ?? allTasks.filter((t) => t.status === 'completed').length
  const inProgressTasks = summary.data?.in_progress ?? allTasks.filter((t) => t.status === 'in_progress').length
  const pendingTasks = summary.data?.pending ?? allTasks.filter((t) => t.status === 'pending').length
  const overdueTasks = summary.data?.overdue ?? allTasks.filter((t) => t.is_overdue).length
  const upcoming7Days = summary.data?.upcoming_7_days ?? 0

  const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0

  // Priority Distribution
  const priorityBreakdown = useMemo(() => {
    const high = allTasks.filter((t) => t.priority === 'high').length
    const medium = allTasks.filter((t) => t.priority === 'medium').length
    const low = allTasks.filter((t) => t.priority === 'low').length
    return { high, medium, low }
  }, [allTasks])

  // Radial progress calculations
  const radius = 38
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset = circumference - (completionRate / 100) * circumference

  // Manager Feedback Items
  const feedbackLogs = useMemo(() => {
    return allLogs.filter((l) => l.manager_feedback && l.manager_feedback.trim().length > 0).slice(0, 4)
  }, [allLogs])

  return (
    <div className="analytics-hub">
      {/* Header Banner */}
      <div className="analytics-hero">
        <div className="analytics-hero__left">
          <h1 className="analytics-hero__title">My Task Analytics</h1>
          <p className="analytics-hero__subtitle">Your clear task overview.</p>
        </div>
      </div>

      <AsyncState status={summary.status} error={summary.error} isEmpty={false}>
        {/* Top 4 Performance KPI Cards */}
        <div className="analytics-kpi-grid">
          {/* Card 1: Task Completion Rate */}
          <div className="analytics-kpi-card">
            <div className="analytics-kpi-card__top">
              <span className="analytics-kpi-card__label">Task Completion</span>
              <div className="analytics-kpi-icon analytics-kpi-icon--violet">
                <Target size={18} />
              </div>
            </div>

            <div className="analytics-kpi-card__body">
              <div className="analytics-radial-wrap">
                <svg className="analytics-radial-svg" width="76" height="76" viewBox="0 0 90 90">
                  <circle
                    className="analytics-radial-bg"
                    cx="45"
                    cy="45"
                    r={radius}
                    strokeWidth="8"
                  />
                  <circle
                    className="analytics-radial-fill"
                    cx="45"
                    cy="45"
                    r={radius}
                    strokeWidth="8"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                  />
                </svg>
                <span className="analytics-radial-num">
                  {totalTasks > 0 ? `${completionRate}%` : '—'}
                </span>
              </div>

              <div className="analytics-kpi-card__details">
                <div className="analytics-kpi-card__main-val">{completedTasks} of {totalTasks}</div>
                <div className="analytics-kpi-card__sub-lbl">Tasks Completed</div>
                <span className={`analytics-trend-pill ${totalTasks > 0 ? 'analytics-trend-pill--up' : ''}`}>
                  <TrendingUp size={12} /> {totalTasks > 0 ? `${completionRate}% Complete` : 'No tasks yet'}
                </span>
              </div>
            </div>
          </div>

          {/* Card 2: In Progress Tasks */}
          <div className="analytics-kpi-card">
            <div className="analytics-kpi-card__top">
              <span className="analytics-kpi-card__label">In Progress</span>
              <div className="analytics-kpi-icon analytics-kpi-icon--indigo">
                <Clock size={18} />
              </div>
            </div>

            <div className="analytics-kpi-card__body-simple">
              <div className="analytics-kpi-card__large-val">{inProgressTasks}</div>
              <div className="analytics-kpi-card__sub-lbl">Tasks currently being worked on</div>
              <div className="analytics-kpi-card__footer-tag">
                Active Deliverables
              </div>
            </div>
          </div>

          {/* Card 3: Pending Queue */}
          <div className="analytics-kpi-card">
            <div className="analytics-kpi-card__top">
              <span className="analytics-kpi-card__label">Pending Queue</span>
              <div className="analytics-kpi-icon analytics-kpi-icon--emerald">
                <ListChecks size={18} />
              </div>
            </div>

            <div className="analytics-kpi-card__body-simple">
              <div className="analytics-kpi-card__large-val">
                {pendingTasks}
              </div>
              <div className="analytics-kpi-card__sub-lbl">
                Tasks waiting to start
              </div>
              <div className="analytics-kpi-card__footer-tag">
                Upcoming tasks
              </div>
            </div>
          </div>

          {/* Card 4: Upcoming Deadlines */}
          <div className="analytics-kpi-card">
            <div className="analytics-kpi-card__top">
              <span className="analytics-kpi-card__label">Upcoming Deadlines</span>
              <div className="analytics-kpi-icon analytics-kpi-icon--amber">
                <Calendar size={18} />
              </div>
            </div>

            <div className="analytics-kpi-card__body-simple">
              <div className="analytics-kpi-card__large-val" style={{ color: overdueTasks > 0 ? '#ef4444' : '#7c3aed' }}>
                {upcoming7Days}
              </div>
              <div className="analytics-kpi-card__sub-lbl">
                {overdueTasks > 0 ? `${overdueTasks} task currently overdue` : 'Upcoming due dates'}
              </div>
              <div className="analytics-kpi-card__footer-tag">
                {overdueTasks === 0 ? 'All deadlines on track ✓' : 'Review overdue items ⚠️'}
              </div>
            </div>
          </div>
        </div>

        {/* Task Priority & Urgency Breakdown */}
        <div className="analytics-panel">
          <div className="analytics-panel__header">
            <div>
              <h3 className="analytics-panel__title">Task Priority &amp; Work Breakdown</h3>
              <p className="analytics-panel__subtitle">Urgency allocation across your active workload</p>
            </div>
          </div>

          <div className="analytics-priority-wrap">
            {/* Visual Distribution Bar */}
            <div className="analytics-dist-bar">
              {totalTasks > 0 ? (
                <>
                  <div
                    className="analytics-dist-segment analytics-dist-segment--high"
                    style={{ width: `${(priorityBreakdown.high / totalTasks) * 100}%` }}
                    title={`High Priority: ${priorityBreakdown.high}`}
                  />
                  <div
                    className="analytics-dist-segment analytics-dist-segment--med"
                    style={{ width: `${(priorityBreakdown.medium / totalTasks) * 100}%` }}
                    title={`Medium Priority: ${priorityBreakdown.medium}`}
                  />
                  <div
                    className="analytics-dist-segment analytics-dist-segment--low"
                    style={{ width: `${(priorityBreakdown.low / totalTasks) * 100}%` }}
                    title={`Low Priority: ${priorityBreakdown.low}`}
                  />
                </>
              ) : (
                <div className="analytics-dist-segment analytics-dist-segment--empty" style={{ width: '100%' }} />
              )}
            </div>

            {/* Priority Metric Columns */}
            <div className="analytics-priority-cols">
              <div className="analytics-p-col">
                <div className="analytics-p-row__label">
                  <span className="analytics-p-dot analytics-p-dot--high" />
                  <span className="analytics-p-col__title">High Priority</span>
                </div>
                <span className="analytics-p-col__val">{priorityBreakdown.high} tasks</span>
              </div>

              <div className="analytics-p-col">
                <div className="analytics-p-row__label">
                  <span className="analytics-p-dot analytics-p-dot--med" />
                  <span className="analytics-p-col__title">Medium Priority</span>
                </div>
                <span className="analytics-p-col__val">{priorityBreakdown.medium} tasks</span>
              </div>

              <div className="analytics-p-col">
                <div className="analytics-p-row__label">
                  <span className="analytics-p-dot analytics-p-dot--low" />
                  <span className="analytics-p-col__title">Low Priority</span>
                </div>
                <span className="analytics-p-col__val">{priorityBreakdown.low} tasks</span>
              </div>
            </div>

            {/* Pipeline Status Breakdown */}
            <div className="analytics-pipeline-stats">
              <div className="analytics-pipe-pill">
                <span className="analytics-pipe-pill__lbl">In Progress</span>
                <span className="analytics-pipe-pill__val">{inProgressTasks}</span>
              </div>
              <div className="analytics-pipe-pill">
                <span className="analytics-pipe-pill__lbl">Pending Queue</span>
                <span className="analytics-pipe-pill__val">{pendingTasks}</span>
              </div>
              <div className="analytics-pipe-pill">
                <span className="analytics-pipe-pill__lbl">Completed</span>
                <span className="analytics-pipe-pill__val" style={{ color: '#10b981' }}>{completedTasks}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Manager Reviews & Feedback */}
        <div className="analytics-panel">
          <div className="analytics-panel__header">
            <div className="analytics-panel__title-icon-wrap">
              <MessageSquareQuote size={18} />
              <div>
                <h3 className="analytics-panel__title">Manager Reviews &amp; Feedback Notes</h3>
                <p className="analytics-panel__subtitle">Helpful remarks and feedback from your daily submissions</p>
              </div>
            </div>
            <Link to="/daily-updates" className="analytics-panel__link">
              View All Logs <ArrowUpRight size={13} />
            </Link>
          </div>

          {feedbackLogs.length > 0 ? (
            <div className="analytics-feedback-grid">
              {feedbackLogs.map((log) => (
                <div className="analytics-feedback-card" key={log.id}>
                  <div className="analytics-feedback-card__top">
                    <span className="analytics-feedback-card__date">
                      <Calendar size={13} /> {formatDate(log.date)}
                    </span>
                    <span
                      className={`analytics-status-tag analytics-status-tag--${log.status}`}
                    >
                      {log.status}
                    </span>
                  </div>
                  <p className="analytics-feedback-card__quote">
                    “{log.manager_feedback}”
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="analytics-empty-box">
              <CheckCircle2 size={24} className="text-muted" />
              <p>No revision remarks from your manager. All submissions are in good standing!</p>
            </div>
          )}
        </div>
      </AsyncState>
    </div>
  )
}
