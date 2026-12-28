import { useCallback, useMemo, useState, type FormEvent } from 'react'
import {
  Users,
  UserCheck,
  UserX,
  Search,
  AlertTriangle,
  CheckCircle2,
  TrendingUp,
  ShieldAlert,
  RotateCcw,
  UserMinus,
  Plus,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Building2,
} from 'lucide-react'
import { useAsync } from '@/hooks/useAsync'
import { AsyncState } from '@/components/AsyncState'
import {
  getEmployeeRoster,
  updateEmployeeStatus,
  createTask,
  ApiError,
} from '@/services/api'
import type { EmployeeRosterEntry, TaskPriority } from '@/types'
import './manager.css'

type SortKey =
  | 'full_name'
  | 'department'
  | 'total_tasks'
  | 'completed_tasks'
  | 'pending_tasks'
  | 'overdue_tasks'
  | 'completion_rate'

function todayIso(): string {
  return new Date().toISOString().slice(0, 10)
}

export function ManagerEmployees() {
  const fetchRoster = useCallback(() => getEmployeeRoster(), [])
  const { data, status, error, refetch } = useAsync(fetchRoster)

  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all')
  const [departmentFilter, setDepartmentFilter] = useState<string>('all')
  const [searchTerm, setSearchTerm] = useState('')

  // Sorting State
  const [sortKey, setSortKey] = useState<SortKey>('full_name')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc')

  // Confirmation Modal for Deactivate / Reactivate
  const [confirmTarget, setConfirmTarget] = useState<{
    employee: EmployeeRosterEntry
    targetActive: boolean
  } | null>(null)
  const [deactivateConfirmText, setDeactivateConfirmText] = useState('')
  const [actionPending, setActionPending] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [actionSuccess, setActionSuccess] = useState<string | null>(null)

  // Quick Assign Task Modal State
  const [assignModalEmployee, setAssignModalEmployee] = useState<EmployeeRosterEntry | null>(null)
  const [taskTitle, setTaskTitle] = useState('')
  const [taskDesc, setTaskDesc] = useState('')
  const [taskPriority, setTaskPriority] = useState<TaskPriority>('medium')
  const [taskAssignedDate, setTaskAssignedDate] = useState(todayIso())
  const [taskDueDate, setTaskDueDate] = useState('')
  const [taskBlocker, setTaskBlocker] = useState('')
  const [taskCreating, setTaskCreating] = useState(false)
  const [taskCreateError, setTaskCreateError] = useState<string | null>(null)

  // Unique departments
  const departments = useMemo(() => {
    const roster = data ?? []
    const set = new Set<string>()
    roster.forEach((e) => {
      if (e.department && e.department.trim()) {
        set.add(e.department.trim())
      }
    })
    return Array.from(set).sort()
  }, [data])

  // Metrics roll-ups
  const metrics = useMemo(() => {
    const roster = data ?? []
    const total = roster.length
    const active = roster.filter((e) => e.is_active).length
    const inactive = roster.filter((e) => !e.is_active).length
    const totalTasks = roster.reduce((acc, e) => acc + e.total_tasks, 0)
    const completedTasks = roster.reduce((acc, e) => acc + e.completed_tasks, 0)
    const overallRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0

    return { total, active, inactive, overallRate }
  }, [data])

  // Filtered & Sorted employees
  const processedEmployees = useMemo(() => {
    const roster = data ?? []
    const filtered = roster.filter((emp) => {
      // Status filter
      if (statusFilter === 'active' && !emp.is_active) return false
      if (statusFilter === 'inactive' && emp.is_active) return false

      // Department filter
      if (departmentFilter !== 'all' && emp.department !== departmentFilter) {
        return false
      }

      // Search term
      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase()
        const matchName = emp.full_name.toLowerCase().includes(query)
        const matchEmail = emp.email.toLowerCase().includes(query)
        const matchDept = (emp.department || '').toLowerCase().includes(query)
        const matchJob = (emp.job_title || '').toLowerCase().includes(query)
        if (!matchName && !matchEmail && !matchDept && !matchJob) return false
      }

      return true
    })

    // Sort
    return [...filtered].sort((a, b) => {
      let aVal = a[sortKey]
      let bVal = b[sortKey]

      if (aVal === null || aVal === undefined) aVal = ''
      if (bVal === null || bVal === undefined) bVal = ''

      if (typeof aVal === 'string' && typeof bVal === 'string') {
        return sortOrder === 'asc'
          ? aVal.localeCompare(bVal)
          : bVal.localeCompare(aVal)
      }

      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return sortOrder === 'asc' ? aVal - bVal : bVal - aVal
      }

      return 0
    })
  }, [data, statusFilter, departmentFilter, searchTerm, sortKey, sortOrder])

  function handleSort(key: SortKey) {
    if (sortKey === key) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setSortOrder('asc')
    }
  }

  function renderSortIcon(key: SortKey) {
    if (sortKey !== key) {
      return <ArrowUpDown size={12} className="sort-icon--idle" />
    }
    return sortOrder === 'asc' ? (
      <ArrowUp size={12} className="sort-icon--active" />
    ) : (
      <ArrowDown size={12} className="sort-icon--active" />
    )
  }

  // Deactivate / Reactivate
  function openConfirmModal(employee: EmployeeRosterEntry, targetActive: boolean) {
    setConfirmTarget({ employee, targetActive })
    setDeactivateConfirmText('')
    setActionError(null)
  }

  function closeConfirmModal() {
    if (actionPending) return
    setConfirmTarget(null)
    setDeactivateConfirmText('')
    setActionError(null)
  }

  async function handleToggleStatus() {
    if (!confirmTarget) return
    const { employee, targetActive } = confirmTarget

    setActionPending(true)
    setActionError(null)
    try {
      await updateEmployeeStatus(employee.id, targetActive)
      setActionSuccess(
        targetActive
          ? `Employee ${employee.full_name} has been reactivated successfully.`
          : `Employee ${employee.full_name} has been deactivated. All historical work and deliverables remain safely preserved.`,
      )
      window.setTimeout(() => setActionSuccess(null), 6000)
      closeConfirmModal()
      refetch()
    } catch (err) {
      setActionError(
        err instanceof ApiError
          ? err.message
          : 'Failed to update employee status. Please try again.',
      )
    } finally {
      setActionPending(false)
    }
  }

  // Quick Assign Task
  function openAssignModal(employee: EmployeeRosterEntry) {
    setAssignModalEmployee(employee)
    setTaskTitle('')
    setTaskDesc('')
    setTaskPriority('medium')
    setTaskAssignedDate(todayIso())
    setTaskDueDate('')
    setTaskBlocker('')
    setTaskCreateError(null)
  }

  function closeAssignModal() {
    if (taskCreating) return
    setAssignModalEmployee(null)
    setTaskCreateError(null)
  }

  async function handleAssignSubmit(e: FormEvent) {
    e.preventDefault()
    if (!assignModalEmployee) return
    if (!taskTitle.trim()) {
      setTaskCreateError('Task title is required.')
      return
    }

    setTaskCreating(true)
    setTaskCreateError(null)
    try {
      await createTask({
        title: taskTitle.trim(),
        description: taskDesc.trim() || null,
        priority: taskPriority,
        assigned_date: taskAssignedDate,
        due_date: taskDueDate || null,
        assignee_id: assignModalEmployee.id,
        blocker_note: taskBlocker.trim() || null,
      })
      setActionSuccess(
        `Task "${taskTitle.trim()}" successfully assigned to ${assignModalEmployee.full_name}! Notifications sent.`,
      )
      window.setTimeout(() => setActionSuccess(null), 6000)
      closeAssignModal()
      refetch()
    } catch (err) {
      setTaskCreateError(
        err instanceof ApiError
          ? err.message
          : 'Failed to assign task. Please try again.',
      )
    } finally {
      setTaskCreating(false)
    }
  }

  return (
    <div className="manager-employees-page">
      {/* Header */}
      <div className="page-header">
        <div>
          <h2 className="page-header__title">Employees &amp; Team Roster</h2>
          <p className="page-header__subtext">
            Manage your team members, active status, workload distribution, and historical deliverables.
          </p>
        </div>
      </div>

      {/* Success Notification */}
      {actionSuccess && (
        <div className="form-success" role="status" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <CheckCircle2 size={16} />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* KPI Stats Cards */}
      <div className="manager-employees__kpis">
        <div className="manager-kpi-card">
          <div className="manager-kpi-card__icon manager-kpi-card__icon--total">
            <Users size={18} />
          </div>
          <div>
            <div className="manager-kpi-card__value">{metrics.total}</div>
            <div className="manager-kpi-card__label">Total Roster</div>
          </div>
        </div>

        <div className="manager-kpi-card">
          <div className="manager-kpi-card__icon manager-kpi-card__icon--active">
            <UserCheck size={18} />
          </div>
          <div>
            <div className="manager-kpi-card__value">{metrics.active}</div>
            <div className="manager-kpi-card__label">Active Members</div>
          </div>
        </div>

        <div className="manager-kpi-card">
          <div className="manager-kpi-card__icon manager-kpi-card__icon--inactive">
            <UserX size={18} />
          </div>
          <div>
            <div className="manager-kpi-card__value">{metrics.inactive}</div>
            <div className="manager-kpi-card__label">Former / Deactivated</div>
          </div>
        </div>

        <div className="manager-kpi-card">
          <div className="manager-kpi-card__icon manager-kpi-card__icon--rate">
            <TrendingUp size={18} />
          </div>
          <div>
            <div className="manager-kpi-card__value">{metrics.overallRate}%</div>
            <div className="manager-kpi-card__label">Team Completion Rate</div>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="manager-employees__controls">
        <div className="manager-employees__tabs">
          <button
            type="button"
            className={`manager-filter-tab ${statusFilter === 'all' ? 'manager-filter-tab--active' : ''}`}
            onClick={() => setStatusFilter('all')}
          >
            All ({metrics.total})
          </button>
          <button
            type="button"
            className={`manager-filter-tab ${statusFilter === 'active' ? 'manager-filter-tab--active' : ''}`}
            onClick={() => setStatusFilter('active')}
          >
            Active ({metrics.active})
          </button>
          <button
            type="button"
            className={`manager-filter-tab ${statusFilter === 'inactive' ? 'manager-filter-tab--active' : ''}`}
            onClick={() => setStatusFilter('inactive')}
          >
            Deactivated ({metrics.inactive})
          </button>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
          {/* Department Filter */}
          <div className="manager-dept-filter-wrap">
            <Building2 size={14} className="manager-dept-filter-icon" />
            <select
              className="form-select manager-dept-select"
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
            >
              <option value="all">All Departments ({departments.length})</option>
              {departments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          {/* Search Bar */}
          <div className="manager-employees__search-wrap">
            <Search size={14} className="manager-employees__search-icon" />
            <input
              type="text"
              className="form-input manager-employees__search-input"
              placeholder="Search employee, email, title..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          {/* Top Assign Task Button */}
          <button
            type="button"
            className="btn btn--primary"
            style={{ fontSize: '0.8rem', height: '36px', gap: '6px' }}
            onClick={() => {
              const firstActive = (data ?? []).find((e) => e.is_active)
              if (firstActive) openAssignModal(firstActive)
            }}
            title="Assign task to an employee"
          >
            <Plus size={15} strokeWidth={2.2} />
            <span>Assign Task</span>
          </button>
        </div>
      </div>

      {/* Main Employee Table */}
      <AsyncState
        status={status}
        error={error}
        isEmpty={(data ?? []).length === 0}
        emptyTitle="No employees yet"
      >
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th
                  onClick={() => handleSort('full_name')}
                  style={{ cursor: 'pointer', userSelect: 'none' }}
                  title="Sort by employee name"
                >
                  <span className="th-sort-inner">
                    Employee {renderSortIcon('full_name')}
                  </span>
                </th>
                <th
                  onClick={() => handleSort('department')}
                  style={{ cursor: 'pointer', userSelect: 'none' }}
                  title="Sort by department"
                >
                  <span className="th-sort-inner">
                    Department {renderSortIcon('department')}
                  </span>
                </th>
                <th>Status</th>
                <th
                  onClick={() => handleSort('total_tasks')}
                  style={{ cursor: 'pointer', userSelect: 'none' }}
                  title="Sort by total tasks"
                >
                  <span className="th-sort-inner">
                    Tasks {renderSortIcon('total_tasks')}
                  </span>
                </th>
                <th
                  onClick={() => handleSort('completed_tasks')}
                  style={{ cursor: 'pointer', userSelect: 'none' }}
                  title="Sort by completed tasks"
                >
                  <span className="th-sort-inner">
                    Completed {renderSortIcon('completed_tasks')}
                  </span>
                </th>
                <th>Pending</th>
                <th
                  onClick={() => handleSort('overdue_tasks')}
                  style={{ cursor: 'pointer', userSelect: 'none' }}
                  title="Sort by overdue tasks"
                >
                  <span className="th-sort-inner">
                    Overdue {renderSortIcon('overdue_tasks')}
                  </span>
                </th>
                <th
                  onClick={() => handleSort('completion_rate')}
                  style={{ cursor: 'pointer', userSelect: 'none' }}
                  title="Sort by completion rate"
                >
                  <span className="th-sort-inner">
                    Completion {renderSortIcon('completion_rate')}
                  </span>
                </th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {processedEmployees.map((emp) => {
                const initials = emp.full_name
                  .split(' ')
                  .map((n) => n[0])
                  .join('')
                  .toUpperCase()
                  .slice(0, 2)

                return (
                  <tr key={emp.id} className={!emp.is_active ? 'employee-row--inactive' : ''}>
                    <td>
                      <div className="employee-roster-profile">
                        <div className={`employee-roster-avatar ${!emp.is_active ? 'employee-roster-avatar--inactive' : ''}`}>
                          {initials}
                        </div>
                        <div className="employee-roster-name">
                          <span style={{ fontWeight: 600, color: emp.is_active ? 'var(--color-text-primary)' : 'var(--color-text-muted)' }}>
                            {emp.full_name}
                          </span>
                          <span className="employee-roster-name__email">{emp.email}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div style={{ fontSize: '0.82rem', fontWeight: 500 }}>{emp.department ?? '—'}</div>
                      {emp.job_title && (
                        <div style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)' }}>{emp.job_title}</div>
                      )}
                    </td>
                    <td>
                      {emp.is_active ? (
                        <span className="employee-status-badge employee-status-badge--active">
                          <span className="employee-status-dot employee-status-dot--active" />
                          Active
                        </span>
                      ) : (
                        <span className="employee-status-badge employee-status-badge--inactive">
                          <span className="employee-status-dot employee-status-dot--inactive" />
                          Deactivated
                        </span>
                      )}
                    </td>
                    <td style={{ fontWeight: 600 }}>{emp.total_tasks}</td>
                    <td style={{ color: 'var(--color-success)', fontWeight: 600 }}>{emp.completed_tasks}</td>
                    <td>{emp.pending_tasks + emp.in_progress_tasks}</td>
                    <td className={emp.overdue_tasks > 0 ? 'ranked-list__count--danger' : undefined}>
                      {emp.overdue_tasks}
                    </td>
                    <td>
                      {emp.total_tasks > 0 ? (
                        <div className="progress-cell">
                          <div className="progress-cell__track">
                            <div
                              className="progress-cell__fill"
                              style={{
                                width: `${emp.completion_rate}%`,
                                background: emp.is_active ? 'var(--color-success)' : 'var(--color-text-muted)',
                              }}
                            />
                          </div>
                          <span style={{ fontSize: '0.78rem', fontWeight: 600 }}>{emp.completion_rate}%</span>
                        </div>
                      ) : (
                        <span style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>No tasks yet</span>
                      )}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        {emp.is_active ? (
                          <>
                            <button
                              type="button"
                              className="employee-action-btn employee-action-btn--assign"
                              onClick={() => openAssignModal(emp)}
                              title={`Assign new task directly to ${emp.full_name}`}
                            >
                              <Plus size={13} strokeWidth={2.2} />
                              <span>Assign Task</span>
                            </button>
                            <button
                              type="button"
                              className="employee-action-btn employee-action-btn--deactivate"
                              onClick={() => openConfirmModal(emp, false)}
                              title="Deactivate account (preserves all work and historical data)"
                            >
                              <UserMinus size={13} />
                              <span>Deactivate</span>
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="employee-action-btn employee-action-btn--reactivate"
                            onClick={() => openConfirmModal(emp, true)}
                            title="Restore employee access"
                          >
                            <RotateCcw size={13} />
                            <span>Reactivate</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </AsyncState>

      {/* Quick Assign Task Modal */}
      {assignModalEmployee && (
        <div className="modal-overlay" onClick={closeAssignModal}>
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '520px' }}
          >
            <div className="modal__header">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Plus size={18} style={{ color: 'var(--brass-400, #d4a574)' }} />
                <span>Assign Task to {assignModalEmployee.full_name}</span>
              </h3>
              <button
                type="button"
                className="modal__close"
                onClick={closeAssignModal}
                disabled={taskCreating}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleAssignSubmit}>
              <div className="modal__body">
                <div className="employee-modal-summary" style={{ marginBottom: '0.25rem' }}>
                  <div className="employee-modal-avatar">
                    {assignModalEmployee.full_name.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <div className="employee-modal-name">{assignModalEmployee.full_name}</div>
                    <div className="employee-modal-email">{assignModalEmployee.email}</div>
                    <div className="employee-modal-meta">
                      {assignModalEmployee.department ?? 'General'} • {assignModalEmployee.total_tasks} Total Tasks
                    </div>
                  </div>
                </div>

                <div className="form-field">
                  <label htmlFor="quick-task-title">Task Title *</label>
                  <input
                    id="quick-task-title"
                    type="text"
                    className="form-input form-input--full"
                    placeholder="e.g. Build product overview banner"
                    value={taskTitle}
                    onChange={(e) => setTaskTitle(e.target.value)}
                    disabled={taskCreating}
                    required
                    autoFocus
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="quick-task-desc">Description (Optional)</label>
                  <textarea
                    id="quick-task-desc"
                    className="form-textarea"
                    rows={3}
                    placeholder="Details, deliverable requirements, or instructions..."
                    value={taskDesc}
                    onChange={(e) => setTaskDesc(e.target.value)}
                    disabled={taskCreating}
                  />
                </div>

                <div className="modal__row">
                  <div className="form-field">
                    <label htmlFor="quick-task-priority">Priority</label>
                    <select
                      id="quick-task-priority"
                      className="form-select form-select--full"
                      value={taskPriority}
                      onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
                      disabled={taskCreating}
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="urgent">Urgent</option>
                    </select>
                  </div>

                  <div className="form-field">
                    <label htmlFor="quick-task-due">Due Date (Optional)</label>
                    <input
                      id="quick-task-due"
                      type="date"
                      className="form-input form-input--full"
                      value={taskDueDate}
                      onChange={(e) => setTaskDueDate(e.target.value)}
                      disabled={taskCreating}
                    />
                  </div>
                </div>

                <div className="form-field">
                  <label htmlFor="quick-task-blocker">Blocker Note (Optional)</label>
                  <input
                    id="quick-task-blocker"
                    type="text"
                    className="form-input form-input--full"
                    placeholder="e.g. Waiting on API credentials"
                    value={taskBlocker}
                    onChange={(e) => setTaskBlocker(e.target.value)}
                    disabled={taskCreating}
                  />
                </div>

                {taskCreateError && (
                  <div className="form-field__error" role="alert">
                    {taskCreateError}
                  </div>
                )}
              </div>

              <div className="modal__footer">
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={closeAssignModal}
                  disabled={taskCreating}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn--primary"
                  disabled={taskCreating || !taskTitle.trim()}
                >
                  {taskCreating ? 'Assigning Task...' : 'Assign Task Now'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Modal Dialog for Deactivate / Reactivate */}
      {confirmTarget && (
        <div className="modal-overlay" onClick={closeConfirmModal}>
          <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="modal__header">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {!confirmTarget.targetActive ? (
                  <>
                    <ShieldAlert size={20} style={{ color: 'var(--color-danger)' }} />
                    <span>Deactivate Employee Account</span>
                  </>
                ) : (
                  <>
                    <RotateCcw size={20} style={{ color: 'var(--color-success)' }} />
                    <span>Reactivate Employee Account</span>
                  </>
                )}
              </h3>
              <button
                type="button"
                className="modal__close"
                onClick={closeConfirmModal}
                disabled={actionPending}
              >
                ×
              </button>
            </div>

            <div className="modal__body">
              {!confirmTarget.targetActive ? (
                <>
                  <div className="employee-modal-summary">
                    <div className="employee-modal-avatar">
                      {confirmTarget.employee.full_name.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="employee-modal-name">{confirmTarget.employee.full_name}</div>
                      <div className="employee-modal-email">{confirmTarget.employee.email}</div>
                      <div className="employee-modal-meta">
                        {confirmTarget.employee.department && `${confirmTarget.employee.department} • `}
                        {confirmTarget.employee.total_tasks} Total Tasks ({confirmTarget.employee.completed_tasks} Completed)
                      </div>
                    </div>
                  </div>

                  <div className="employee-modal-warning">
                    <AlertTriangle size={18} className="employee-modal-warning__icon" />
                    <div>
                      <div className="employee-modal-warning__title">Access will be revoked immediately</div>
                      <p>
                        The employee will not be able to log in, reset passwords, or access the workspace.
                      </p>
                    </div>
                  </div>

                  <div className="employee-modal-preservation-box">
                    <CheckCircle2 size={16} style={{ color: 'var(--color-success)', flexShrink: 0 }} />
                    <div>
                      <strong>Historical Work Preservation:</strong> All completed tasks, screenshot attachments, deliverable proof links, daily logs, and analytics will remain <strong>100% preserved</strong> in your company records.
                    </div>
                  </div>

                  {/* Accidental click safeguard */}
                  <div className="form-field" style={{ marginTop: '0.5rem', background: 'var(--color-surface-sunken)', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--color-border)' }}>
                    <label htmlFor="confirm-deactivate-input" style={{ fontWeight: 700, color: 'var(--color-danger, #D96B6B)', display: 'block', marginBottom: '4px' }}>
                      Safety Check: Type "DEACTIVATE" to confirm
                    </label>
                    <input
                      id="confirm-deactivate-input"
                      type="text"
                      className="form-input form-input--full"
                      placeholder="Type DEACTIVATE to unlock"
                      value={deactivateConfirmText}
                      onChange={(e) => setDeactivateConfirmText(e.target.value)}
                      autoComplete="off"
                      autoFocus
                    />
                  </div>
                </>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  <p>
                    Are you sure you want to restore workspace access for <strong>{confirmTarget.employee.full_name}</strong> ({confirmTarget.employee.email})?
                  </p>
                  <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)' }}>
                    Once reactivated, this employee will be able to log in and receive new task assignments.
                  </p>
                </div>
              )}

              {actionError && (
                <div className="form-field__error" role="alert">
                  {actionError}
                </div>
              )}
            </div>

            <div className="modal__footer">
              <button
                type="button"
                className="btn btn--ghost"
                onClick={closeConfirmModal}
                disabled={actionPending}
              >
                Cancel
              </button>
              <button
                type="button"
                className={`btn ${!confirmTarget.targetActive ? 'btn--danger' : 'btn--primary'}`}
                onClick={handleToggleStatus}
                disabled={
                  actionPending ||
                  (!confirmTarget.targetActive && deactivateConfirmText.trim().toUpperCase() !== 'DEACTIVATE')
                }
              >
                {actionPending
                  ? 'Updating...'
                  : !confirmTarget.targetActive
                  ? 'Confirm Deactivation'
                  : 'Confirm Reactivation'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

