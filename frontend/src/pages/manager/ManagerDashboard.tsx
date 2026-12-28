import { useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
  Users,
  ListChecks,
  CheckCircle2,
  AlertTriangle,
  Plus,
  ArrowRight,
  Clock,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useAsync } from '@/hooks/useAsync'
import { AsyncState } from '@/components/AsyncState'
import {
  getManagerOverview,
  getEmployeeRoster,
  getTeamTasks,
  getManagerDailyUpdates,
} from '@/services/api'
import { formatDate } from '@/utils/date'
import './ManagerDashboard.css'
import './manager.css'

function getTimeGreeting(): { greeting: string; icon: string } {
  const hour = new Date().getHours()
  if (hour >= 5 && hour < 12) {
    return { greeting: 'Good Morning', icon: '☀️' }
  } else if (hour >= 12 && hour < 17) {
    return { greeting: 'Good Afternoon', icon: '🌤️' }
  } else if (hour >= 17 && hour < 22) {
    return { greeting: 'Good Evening', icon: '🌆' }
  } else {
    return { greeting: 'Good Night', icon: '🌙' }
  }
}

function toTitleCase(str: string): string {
  if (!str) return ''
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase()
}

export function ManagerDashboard() {
  const { user } = useAuth()
  const { greeting, icon } = getTimeGreeting()
  const rawFirst = user?.full_name ? user.full_name.trim().split(/\s+/)[0] : 'Manager'
  const firstName = toTitleCase(rawFirst)

  const fetchOverview = useCallback(() => getManagerOverview(), [])
  const fetchRoster = useCallback(() => getEmployeeRoster(), [])
  const fetchTeamTasks = useCallback(() => getTeamTasks({ overdue_only: true }), [])
  const fetchPendingUpdates = useCallback(() => getManagerDailyUpdates({ status: 'pending' }), [])


  const overview = useAsync(fetchOverview)
  const roster = useAsync(fetchRoster)
  const overdueTasks = useAsync(fetchTeamTasks)
  const pendingUpdates = useAsync(fetchPendingUpdates)

  const kpis = [
    {
      id: 'workforce',
      label: 'Active Workforce',
      value: overview.data?.total_employees ?? 0,
      sub: 'Active team members',
      icon: Users,
      modifier: 'mgr-kpi-card--gold',
      link: '/manager/employees',
    },
    {
      id: 'pipeline',
      label: 'Ongoing Work',
      value: (overview.data?.pending_tasks ?? 0) + (overview.data?.in_progress_tasks ?? 0),
      sub: `${overview.data?.completed_tasks ?? 0} completed so far`,
      icon: ListChecks,
      modifier: 'mgr-kpi-card--blue',
      link: '/manager/tasks',
    },
    {
      id: 'velocity',
      label: 'Completion Rate',
      value: (overview.data?.total_tasks ?? 0) > 0
        ? `${overview.data?.team_completion_rate ?? 0}%`
        : 'No tasks yet',
      sub: (overview.data?.total_tasks ?? 0) > 0
        ? 'Team completion rate'
        : 'Assign tasks to start tracking',
      icon: CheckCircle2,
      modifier: 'mgr-kpi-card--green',
      link: '/manager/reports',
    },
    {
      id: 'risk',
      label: 'Critical / Overdue',
      value: overview.data?.overdue_tasks ?? 0,
      sub: overview.data?.overdue_tasks ? 'Requires management attention' : 'All deadlines on track',
      icon: AlertTriangle,
      modifier: 'mgr-kpi-card--red',
      link: '/manager/tasks',
    },
  ]

  return (
    <div className="mgr-cockpit">
      {/* Executive Hero Banner */}
      <div className="mgr-hero">
        <div>
          <div className="mgr-hero__greeting-pill">
            <span>{icon}</span>
            <span>{greeting}</span>
          </div>
          <h1 className="mgr-hero__title">
            {greeting}, {firstName}
          </h1>
          <p className="mgr-hero__sub">
            Operational cockpit: Real-time workforce tracking, daily approval queue, and deadline intelligence.
          </p>
        </div>

        <div className="mgr-hero__actions">
          <Link to="/manager/tasks" className="mgr-hero__btn-primary">
            <Plus size={16} />
            <span>Dispatch Task</span>
          </Link>
          <Link to="/manager/daily-updates" className="mgr-hero__btn-secondary">
            <Clock size={16} />
            <span>Review Logs ({pendingUpdates.data?.length ?? 0})</span>
          </Link>
        </div>
      </div>

      {/* KPI Matrix */}
      <AsyncState status={overview.status} error={overview.error} isEmpty={false}>
        <div className="mgr-kpi-grid">
          {kpis.map((kpi) => {
            const Icon = kpi.icon
            return (
              <Link to={kpi.link} className={`mgr-kpi-card ${kpi.modifier}`} key={kpi.id} style={{ textDecoration: 'none', display: 'block' }}>
                <div className="mgr-kpi-card__header">
                  <span className="mgr-kpi-card__label">{kpi.label}</span>
                  <div className="mgr-kpi-card__icon-wrap">
                    <Icon size={18} strokeWidth={2} />
                  </div>
                </div>
                <div className="mgr-kpi-card__value">{kpi.value}</div>
                <div className="mgr-kpi-card__sub">{kpi.sub}</div>
              </Link>
            )
          })}
        </div>
      </AsyncState>

      {/* Double Deck Layout */}
      <div className="mgr-deck-layout">
        {/* Left: Workforce Roster Spotlight */}
        <div className="mgr-panel">
          <div className="mgr-panel__header">
            <h2 className="mgr-panel__title">
              <Users size={16} />
              <span>Workforce Status &amp; Capacity</span>
            </h2>
            <Link to="/manager/employees" className="mgr-panel__link">
              View All ({roster.data?.length ?? 0}) <ArrowRight size={13} style={{ display: 'inline' }} />
            </Link>
          </div>

          <AsyncState
            status={roster.status}
            error={roster.error}
            isEmpty={(roster.data ?? []).length === 0}
            emptyTitle="No team members enrolled"
            emptyDescription="Employees will appear here once they register."
          >
            <div className="mgr-roster-list">
              {(roster.data ?? []).slice(0, 5).map((emp) => (
                <Link to="/manager/employees" className="mgr-roster-item" key={emp.id} style={{ textDecoration: 'none' }}>
                  <div className="mgr-roster-item__left">
                    <div className="mgr-roster-item__avatar">
                      {emp.full_name.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="mgr-roster-item__name">{emp.full_name}</div>
                      <div className="mgr-roster-item__dept">
                        {emp.department ?? 'General'} • {emp.job_title ?? 'Employee'}
                      </div>
                    </div>
                  </div>
                  <span className="mgr-roster-item__badge">
                    {emp.pending_tasks + emp.in_progress_tasks} active tasks
                  </span>
                </Link>
              ))}
            </div>
          </AsyncState>
        </div>

        {/* Right Stack: Pending Approvals & Critical Deadlines */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
          {/* Pending Approvals Feed */}
          <div className="mgr-panel">
            <div className="mgr-panel__header">
              <h2 className="mgr-panel__title">
                <Clock size={16} />
                <span>Pending Daily Approvals</span>
              </h2>
              <Link to="/manager/daily-updates" className="mgr-panel__link">
                Queue ({pendingUpdates.data?.length ?? 0})
              </Link>
            </div>

            <AsyncState
              status={pendingUpdates.status}
              error={pendingUpdates.error}
              isEmpty={(pendingUpdates.data ?? []).length === 0}
              emptyTitle="Approval queue is clear"
              emptyDescription="All submitted daily work updates have been reviewed."
            >
              <div className="mgr-feed-list">
                {(pendingUpdates.data ?? []).slice(0, 3).map((upd) => (
                  <Link to="/manager/daily-updates" className="mgr-feed-item" key={upd.id} style={{ textDecoration: 'none' }}>
                    <div className="mgr-feed-item__top">
                      <span className="mgr-feed-item__title">{upd.employee_name ?? 'Team Member'}</span>
                      <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', fontWeight: 600 }}>
                        {formatDate(upd.date)}
                      </span>
                    </div>

                    <p className="mgr-feed-item__sub" style={{ lineClamp: 2, display: '-webkit-box', WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                      {upd.description}
                    </p>
                  </Link>
                ))}
              </div>
            </AsyncState>
          </div>

          {/* Critical Deadlines / Overdue Feed */}
          <div className="mgr-panel">
            <div className="mgr-panel__header">
              <h2 className="mgr-panel__title" style={{ color: 'var(--color-danger)' }}>
                <AlertTriangle size={16} />
                <span>Critical / Overdue Tasks</span>
              </h2>
              <Link to="/manager/tasks" className="mgr-panel__link">
                All Tasks
              </Link>
            </div>

            <AsyncState
              status={overdueTasks.status}
              error={overdueTasks.error}
              isEmpty={(overdueTasks.data ?? []).length === 0}
              emptyTitle="Zero overdue tasks"
              emptyDescription="All assigned team tasks are within their scheduled deadlines."
            >
              <div className="mgr-feed-list">
                {(overdueTasks.data ?? []).slice(0, 3).map((t) => (
                  <Link to="/manager/tasks" className="mgr-feed-item" key={t.id} style={{ textDecoration: 'none' }}>
                    <div className="mgr-feed-item__top">
                      <span className="mgr-feed-item__title">{t.title}</span>
                      <span className="mgr-feed-badge--auto" title="Automated background engine alerts employee & manager via email and in-app bell">
                        ⚡ Auto-Alerted
                      </span>
                    </div>
                    <div className="mgr-feed-item__sub">
                      Assigned to: <strong>{t.assignee?.full_name ?? 'Unassigned'}</strong> • Due: {formatDate(t.due_date)}
                    </div>
                  </Link>
                ))}
              </div>
            </AsyncState>
          </div>
        </div>
      </div>
    </div>
  )
}
