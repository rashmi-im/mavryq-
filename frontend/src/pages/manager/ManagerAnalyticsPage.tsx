import { useCallback } from 'react'
import { useAsync } from '@/hooks/useAsync'
import { AsyncState } from '@/components/AsyncState'
import { getManagerAnalytics } from '@/services/api'
import './manager.css'

export function ManagerAnalyticsPage() {
  const fetchAnalytics = useCallback(() => getManagerAnalytics(), [])
  const { data, status, error } = useAsync(fetchAnalytics)

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-header__title">Team Analytics</h2>
          <p className="page-header__subtext">
            Where the team is falling behind, and what's blocking progress.
          </p>
        </div>
      </div>

      <AsyncState status={status} error={error} isEmpty={false}>
        <div className="ui-card manager-summary" style={{ marginBottom: 'var(--space-5)' }}>
          <p className="analytics-summary__value">
            {(data?.total_tasks ?? 0) > 0 ? `${data?.overall_completion_rate ?? 0}%` : 'No tasks yet'}
          </p>
          <p className="analytics-summary__label">Overall team completion rate</p>
        </div>

        <div className="analytics-columns">
          <div className="ui-card">
            <div className="ui-card__header">
              <h3>Who's falling behind</h3>
            </div>
            {data && data.falling_behind.length === 0 ? (
              <div className="state-block">
                <p>Nobody is currently behind</p>
                <span>Employees with overdue tasks will show up here.</span>
              </div>
            ) : (
              <div className="ranked-list">
                {(data?.falling_behind ?? []).map((entry) => (
                  <div className="ranked-list__row" key={entry.employee_id}>
                    <span className="ranked-list__name">{entry.employee_name}</span>
                    <span className="ranked-list__count ranked-list__count--danger">
                      {entry.overdue_count} overdue
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="ui-card">
            <div className="ui-card__header">
              <h3>Workload distribution</h3>
            </div>
            <div className="ranked-list">
              {(data?.workload ?? []).map((entry) => (
                <div className="ranked-list__row" key={entry.employee_id}>
                  <div>
                    <p className="ranked-list__name">{entry.employee_name}</p>
                    {entry.above_team_average && (
                      <p className="ranked-list__meta">Above team average</p>
                    )}
                  </div>
                  <span
                    className={`ranked-list__count ${
                      entry.above_team_average ? 'ranked-list__count--warning' : ''
                    }`}
                  >
                    {entry.open_task_count} open
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="ui-card">
            <div className="ui-card__header">
              <h3>Currently overdue tasks</h3>
            </div>
            {data && data.frequently_delayed.length === 0 ? (
              <div className="state-block">
                <p>Nothing overdue right now</p>
              </div>
            ) : (
              <div className="ranked-list">
                {(data?.frequently_delayed ?? []).map((entry) => (
                  <div className="ranked-list__row" key={entry.task_id}>
                    <div>
                      <p className="ranked-list__name">{entry.title}</p>
                      <p className="ranked-list__meta">{entry.employee_name}</p>
                    </div>
                    <span className="ranked-list__count ranked-list__count--danger">
                      {entry.days_overdue}d overdue
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="ui-card">
            <div className="ui-card__header">
              <h3>Recurring blockers</h3>
            </div>
            {data && data.blockers.length === 0 ? (
              <div className="state-block">
                <p>No blockers reported</p>
                <span>Blockers employees flag on tasks will show up here.</span>
              </div>
            ) : (
              <div>
                {(data?.blockers ?? []).map((entry) => (
                  <div className="blocker-item" key={entry.task_id}>
                    <p className="blocker-item__title">{entry.title}</p>
                    <p className="blocker-item__meta">{entry.employee_name}</p>
                    <span className="blocker-item__note">{entry.blocker_note}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </AsyncState>
    </div>
  )
}
