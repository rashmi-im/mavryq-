import { useCallback, useMemo, useState, type FormEvent } from 'react'
import {
  Link as LinkIcon,
  ExternalLink,
  MessageSquare,
} from 'lucide-react'
import { useAsync } from '@/hooks/useAsync'
import { AsyncState } from '@/components/AsyncState'
import { StatusBadge } from '@/components/StatusBadge'
import { PriorityBadge } from '@/components/PriorityBadge'
import { DueDateBadge } from '@/components/DueDateBadge'
import { ImageModal } from '@/components/ImageModal'
import { TaskDiscussionModal } from '@/components/TaskDiscussionModal'
import {
  getEmployeeRoster,
  getTeamTasks,
  createTask,
  ApiError,
} from '@/services/api'
import { formatDeliverableLink } from '@/utils/linkFormatter'
import { getAttachmentUrl } from '@/utils/constants'
import type { Task, TaskPriority, TaskStatus } from '@/types'
import './manager.css'

function todayIso(): string {
  return new Date().toISOString().slice(0, 10)
}

const EMPTY_FORM = {
  title: '',
  description: '',
  assigneeId: '',
  priority: 'medium' as TaskPriority,
  assignedDate: todayIso(),
  dueDate: '',
  blockerNote: '',
}

export function ManagerTasks() {
  const [employeeId, setEmployeeId] = useState<string>('')
  const [statusFilter, setStatusFilter] = useState<string>('')
  const [priorityFilter, setPriorityFilter] = useState<string>('')
  const [overdueOnly, setOverdueOnly] = useState(false)

  // Lightbox Modal State
  const [lightboxImage, setLightboxImage] = useState<string | null>(null)
  const [lightboxTitle, setLightboxTitle] = useState<string>('Task Deliverable')

  const fetchRoster = useCallback(() => getEmployeeRoster(), [])
  const roster = useAsync(fetchRoster)

  const fetchTasks = useCallback(
    () =>
      getTeamTasks({
        employee_id: employeeId ? Number(employeeId) : undefined,
        status: (statusFilter || undefined) as TaskStatus | undefined,
        priority: (priorityFilter || undefined) as TaskPriority | undefined,
        overdue_only: overdueOnly || undefined,
      }),
    [employeeId, statusFilter, priorityFilter, overdueOnly]
  )
  const tasks = useAsync(fetchTasks)

  const hasActiveFilters = useMemo(
    () => Boolean(employeeId || statusFilter || priorityFilter || overdueOnly),
    [employeeId, statusFilter, priorityFilter, overdueOnly]
  )

  // ---- Create Task modal ----
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [form, setForm] = useState(EMPTY_FORM)
  const [formErrors, setFormErrors] = useState<Record<string, string>>({})
  const [createPending, setCreatePending] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  // Task Discussion / Review Modal State
  const [discussionTask, setDiscussionTask] = useState<Task | null>(null)

  function openCreateModal() {

    setForm(EMPTY_FORM)
    setFormErrors({})
    setCreateError(null)
    setShowCreateModal(true)
  }

  function closeCreateModal() {
    if (createPending) return
    setShowCreateModal(false)
  }

  function updateField<K extends keyof typeof EMPTY_FORM>(key: K, value: (typeof EMPTY_FORM)[K]) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  function validate(): Record<string, string> {
    const errors: Record<string, string> = {}
    if (!form.title.trim()) errors.title = 'Title is required.'
    if (!form.assigneeId) errors.assigneeId = 'Choose an employee to assign this task to.'
    if (!form.assignedDate) errors.assignedDate = 'Assigned date is required.'
    if (form.dueDate && form.assignedDate && form.dueDate < form.assignedDate) {
      errors.dueDate = 'Due date cannot be before the assigned date.'
    }
    return errors
  }

  async function handleCreateSubmit(e: FormEvent) {
    e.preventDefault()
    const errors = validate()
    setFormErrors(errors)
    if (Object.keys(errors).length > 0) return

    setCreatePending(true)
    setCreateError(null)
    try {
      await createTask({
        title: form.title.trim(),
        description: form.description.trim() || null,
        priority: form.priority,
        assigned_date: form.assignedDate,
        due_date: form.dueDate || null,
        assignee_id: Number(form.assigneeId),
        blocker_note: form.blockerNote.trim() || null,
      })
      setShowCreateModal(false)
      setForm(EMPTY_FORM)
      tasks.refetch()
      setSuccessMessage('Task created and assigned successfully.')
      window.setTimeout(() => setSuccessMessage(null), 4000)
    } catch (err) {
      setCreateError(err instanceof ApiError ? err.message : 'Could not create this task. Please try again.')
    } finally {
      setCreatePending(false)
    }
  }

  const rosterIsEmpty = roster.status === 'success' && (roster.data ?? []).length === 0

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-header__title">Team Tasks</h2>
          <p className="page-header__subtext">Every task assigned across your team.</p>
        </div>
        <button type="button" className="btn btn--primary" onClick={openCreateModal}>
          Create Task
        </button>
      </div>

      {successMessage && (
        <div className="form-success" role="status">
          {successMessage}
        </div>
      )}

      <div className="filter-bar">
        <div className="filter-bar__field">
          <label htmlFor="employee-filter">Employee</label>
          <select
            id="employee-filter"
            className="form-select"
            value={employeeId}
            onChange={(e) => setEmployeeId(e.target.value)}
          >
            <option value="">All employees</option>
            {(roster.data ?? []).map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.full_name}{!emp.is_active ? ' (Former / Deactivated)' : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-bar__field">
          <label htmlFor="status-filter">Status</label>
          <select
            id="status-filter"
            className="form-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All statuses</option>
            <option value="pending">Pending</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
          </select>
        </div>

        <div className="filter-bar__field">
          <label htmlFor="priority-filter">Priority</label>
          <select
            id="priority-filter"
            className="form-select"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
          >
            <option value="">All priorities</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </select>
        </div>

        <div className="filter-bar__field">
          <label htmlFor="overdue-filter">Due date</label>
          <select
            id="overdue-filter"
            className="form-select"
            value={overdueOnly ? 'overdue' : ''}
            onChange={(e) => setOverdueOnly(e.target.value === 'overdue')}
          >
            <option value="">All tasks</option>
            <option value="overdue">Overdue only</option>
          </select>
        </div>
      </div>

      <AsyncState
        status={tasks.status}
        error={tasks.error}
        isEmpty={(tasks.data ?? []).length === 0}
        emptyTitle={hasActiveFilters ? 'No tasks match these filters' : 'No tasks yet'}
      >
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Task</th>
                <th>Employee</th>
                <th>Priority</th>
                <th>Status</th>
                <th>Due date</th>
                <th>Deliverable / Output</th>
                <th>Discussion &amp; Review</th>
                <th>Alerts</th>
              </tr>
            </thead>
            <tbody>
              {(tasks.data ?? []).map((task) => {
                const sub = task.latest_submission
                return (
                  <tr key={task.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{task.title}</div>
                      {task.description && (
                        <div
                          style={{
                            fontSize: '0.75rem',
                            color: 'var(--color-text-muted)',
                            maxWidth: '240px',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {task.description}
                        </div>
                      )}
                    </td>
                    <td className="data-table__muted">{task.assignee.full_name}</td>
                    <td>
                      <PriorityBadge priority={task.priority} />
                    </td>
                    <td>
                      <StatusBadge status={task.status} isOverdue={task.is_overdue} />
                    </td>
                    <td>
                      <DueDateBadge dueDate={task.due_date} status={task.status} />
                    </td>
                    <td>
                      {sub ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                          {sub.attachment_url && (
                            <div
                              onClick={() => {
                                setLightboxImage(sub.attachment_url!)
                                setLightboxTitle(`Task Deliverable: ${task.title} (${task.assignee.full_name})`)
                              }}
                              title="Click to view full screenshot"
                              style={{
                                width: '38px',
                                height: '28px',
                                borderRadius: '4px',
                                overflow: 'hidden',
                                border: '1px solid var(--color-border)',
                                cursor: 'pointer',
                                position: 'relative',
                                flexShrink: 0,
                              }}
                            >
                              <img
                                src={getAttachmentUrl(sub.attachment_url)}
                                alt="Deliverable"
                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                              />
                            </div>
                          )}
                          {sub.proof_link && (
                            <a
                              href={sub.proof_link}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={sub.proof_link}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '3px',
                                padding: '2px 6px',
                                background: 'var(--color-surface-sunken)',
                                border: '1px solid var(--color-border)',
                                borderRadius: '4px',
                                color: 'var(--brass-400, #d4a574)',
                                fontSize: '0.72rem',
                                textDecoration: 'none',
                                maxWidth: '140px',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              <LinkIcon size={11} />
                              <span>{formatDeliverableLink(sub.proof_link).label}</span>
                              <ExternalLink size={10} />
                            </a>
                          )}
                          {sub.notes && (
                            <span
                              title={sub.notes}
                              style={{
                                fontSize: '0.72rem',
                                color: 'var(--color-text-secondary)',
                                maxWidth: '120px',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                                fontStyle: 'italic',
                              }}
                            >
                              “{sub.notes}”
                            </span>
                          )}
                        </div>
                      ) : task.status === 'completed' ? (
                        <span className="data-table__muted" style={{ fontSize: '0.75rem' }}>Completed</span>
                      ) : (
                        <span className="data-table__muted" style={{ fontSize: '0.75rem' }}>—</span>
                      )}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn--outline btn--sm"
                        onClick={() => setDiscussionTask(task)}
                        style={{
                          fontSize: '0.75rem',
                          padding: '3px 8px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                        }}
                        title="Open discussion thread to text employee, give feedback, or request revisions"
                      >
                        <MessageSquare size={13} />
                        <span>Discussion</span>
                        {Boolean(task.comments_count && task.comments_count > 0) && (
                          <span className="task-comments-badge">{task.comments_count}</span>
                        )}
                      </button>
                    </td>
                    <td>
                      {task.status === 'completed' ? (
                        <span style={{ fontSize: '0.78rem', color: 'var(--color-success)', fontWeight: 700 }}>Done ✓</span>
                      ) : task.is_overdue ? (
                        <span style={{ fontSize: '0.75rem', color: 'var(--color-danger)', fontWeight: 700 }} title="Automated scheduler actively sends daily alerts to employee & manager">
                          Overdue (Auto-Alerted)
                        </span>
                      ) : (
                        <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }} title="Automated alerts scheduled for 2d, 1d, and due day">
                          Auto-Tracked ⚡
                        </span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </AsyncState>

      {/* Task Discussion & Review Modal */}
      {discussionTask && (
        <TaskDiscussionModal
          task={discussionTask}
          isOpen={Boolean(discussionTask)}
          onClose={() => setDiscussionTask(null)}
          userRole="manager"
          onTaskUpdated={() => tasks.refetch()}
        />
      )}

      {showCreateModal && (
        <div className="modal-overlay" onClick={closeCreateModal}>
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-task-heading"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal__header">
              <h3 id="create-task-heading">Create Task</h3>
              <button
                type="button"
                className="modal__close"
                aria-label="Close"
                onClick={closeCreateModal}
                disabled={createPending}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} noValidate>
              <div className="modal__body">
                {rosterIsEmpty && (
                  <p className="form-warning">
                    No employees exist yet to assign this task to. Add an employee before creating a task.
                  </p>
                )}

                <div className="form-field">
                  <label htmlFor="task-employee">Employee</label>
                  <select
                    id="task-employee"
                    className="form-select form-select--full"
                    value={form.assigneeId}
                    onChange={(e) => updateField('assigneeId', e.target.value)}
                    disabled={createPending || rosterIsEmpty}
                  >
                    <option value="">Select an active employee…</option>
                    {(roster.data ?? [])
                      .filter((emp) => emp.is_active)
                      .map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.full_name} {emp.department ? `(${emp.department})` : ''}
                        </option>
                      ))}
                  </select>
                  {formErrors.assigneeId && <p className="form-field__error">{formErrors.assigneeId}</p>}
                </div>

                <div className="form-field">
                  <label htmlFor="task-title">Title</label>
                  <input
                    id="task-title"
                    type="text"
                    className="form-input form-input--full"
                    value={form.title}
                    onChange={(e) => updateField('title', e.target.value)}
                    disabled={createPending}
                    maxLength={255}
                  />
                  {formErrors.title && <p className="form-field__error">{formErrors.title}</p>}
                </div>

                <div className="form-field">
                  <label htmlFor="task-description">
                    Description <span className="form-field__optional">(optional)</span>
                  </label>
                  <textarea
                    id="task-description"
                    className="form-textarea"
                    rows={3}
                    value={form.description}
                    onChange={(e) => updateField('description', e.target.value)}
                    disabled={createPending}
                  />
                </div>

                <div className="modal__row">
                  <div className="form-field">
                    <label htmlFor="task-priority">Priority</label>
                    <select
                      id="task-priority"
                      className="form-select form-select--full"
                      value={form.priority}
                      onChange={(e) => updateField('priority', e.target.value as TaskPriority)}
                      disabled={createPending}
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="urgent">Urgent</option>
                    </select>
                  </div>

                  <div className="form-field">
                    <label htmlFor="task-assigned-date">Assigned date</label>
                    <input
                      id="task-assigned-date"
                      type="date"
                      className="form-input form-input--full"
                      value={form.assignedDate}
                      onChange={(e) => updateField('assignedDate', e.target.value)}
                      disabled={createPending}
                    />
                    {formErrors.assignedDate && <p className="form-field__error">{formErrors.assignedDate}</p>}
                  </div>

                  <div className="form-field">
                    <label htmlFor="task-due-date">
                      Due date <span className="form-field__optional">(optional)</span>
                    </label>
                    <input
                      id="task-due-date"
                      type="date"
                      className="form-input form-input--full"
                      value={form.dueDate}
                      onChange={(e) => updateField('dueDate', e.target.value)}
                      disabled={createPending}
                    />
                    {formErrors.dueDate && <p className="form-field__error">{formErrors.dueDate}</p>}
                  </div>
                </div>

                <div className="form-field">
                  <label htmlFor="task-blocker">
                    Blocker note <span className="form-field__optional">(optional)</span>
                  </label>
                  <textarea
                    id="task-blocker"
                    className="form-textarea"
                    rows={2}
                    value={form.blockerNote}
                    onChange={(e) => updateField('blockerNote', e.target.value)}
                    disabled={createPending}
                    placeholder="Only if this task is already known to be blocked on something."
                  />
                </div>

                {createError && (
                  <p className="form-field__error" role="alert">
                    {createError}
                  </p>
                )}
              </div>

              <div className="modal__footer">
                <button type="button" className="btn btn--ghost" onClick={closeCreateModal} disabled={createPending}>
                  Cancel
                </button>
                <button type="submit" className="btn btn--primary" disabled={createPending || rosterIsEmpty}>
                  {createPending ? 'Creating…' : 'Create Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Lightbox Modal */}
      <ImageModal
        imageUrl={lightboxImage}
        title={lightboxTitle}
        onClose={() => setLightboxImage(null)}
      />
    </div>
  )
}
