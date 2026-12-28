import { useCallback, useMemo, useState, useRef, useEffect } from 'react'
import { Link, useSearchParams, useLocation } from 'react-router-dom'
import {
  CalendarClock,
  Image as ImageIcon,
  Link as LinkIcon,
  UploadCloud,
  X,
  ExternalLink,
  CheckCircle2,
  FileCheck,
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
  getMyTasks,
  updateMyTaskStatus,
  submitMyTask,
  uploadFile,
  ApiError,
} from '@/services/api'
import { formatDate } from '@/utils/date'
import { formatDeliverableLink } from '@/utils/linkFormatter'
import { getAttachmentUrl } from '@/utils/constants'
import type { Task, TaskStatus } from '@/types'
import './Tasks.css'

type StatusFilter = 'all' | TaskStatus | 'overdue'

const FILTER_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All statuses' },
  { value: 'pending', label: 'Pending' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
  { value: 'overdue', label: 'Overdue' },
]

const STATUS_UPDATE_OPTIONS: { value: TaskStatus; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
]

export function Tasks() {
  const location = useLocation()
  const isCompletedView = location.pathname === '/completed'

  const [searchParams, setSearchParams] = useSearchParams()
  const statusParam = searchParams.get('status') as StatusFilter | null

  const fetchTasks = useCallback(() => getMyTasks(), [])
  const { data, status, error, refetch } = useAsync(fetchTasks)

  const [filter, setFilter] = useState<StatusFilter>(() => {
    if (isCompletedView) return 'completed'
    if (statusParam && FILTER_OPTIONS.some((o) => o.value === statusParam)) {
      return statusParam
    }
    return 'all'
  })

  useEffect(() => {
    if (isCompletedView) {
      setFilter('completed')
    } else if (statusParam && FILTER_OPTIONS.some((o) => o.value === statusParam)) {
      setFilter(statusParam)
    } else if (!statusParam) {
      setFilter('all')
    }
  }, [statusParam, isCompletedView])

  function handleFilterChange(newFilter: StatusFilter) {
    setFilter(newFilter)
    const nextParams = new URLSearchParams(searchParams)
    if (newFilter === 'all') {
      nextParams.delete('status')
    } else {
      nextParams.set('status', newFilter)
    }
    setSearchParams(nextParams, { replace: true })
  }
  const [updatingId, setUpdatingId] = useState<number | null>(null)
  const [updateError, setUpdateError] = useState<string | null>(null)

  // Submit Work Modal / Panel State
  const [submittingTaskId, setSubmittingTaskId] = useState<number | null>(null)
  const [submissionNotes, setSubmissionNotes] = useState('')
  const [proofLink, setProofLink] = useState('')
  const [attachmentUrl, setAttachmentUrl] = useState<string | null>(null)
  const [attachmentName, setAttachmentName] = useState<string | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitPending, setSubmitPending] = useState(false)

  // Lightbox Image Preview Modal State
  const [lightboxImage, setLightboxImage] = useState<string | null>(null)
  const [lightboxTitle, setLightboxTitle] = useState<string>('Task Deliverable')

  // Task Discussion Modal State
  const [discussionTask, setDiscussionTask] = useState<Task | null>(null)

  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const filteredTasks = useMemo(() => {
    const tasks = data ?? []
    if (filter === 'all') return tasks
    if (filter === 'overdue') return tasks.filter((t) => t.is_overdue)
    return tasks.filter((t) => t.status === filter)
  }, [data, filter])

  async function handleStatusChange(task: Task, nextStatus: TaskStatus) {
    if (nextStatus === task.status) return
    setUpdatingId(task.id)
    setUpdateError(null)
    try {
      await updateMyTaskStatus(task.id, nextStatus)
      refetch()
    } catch (err) {
      setUpdateError(
        err instanceof ApiError
          ? err.message
          : 'Could not update this task. Please try again.',
      )
    } finally {
      setUpdatingId(null)
    }
  }

  function openSubmitPanel(task: Task) {
    setSubmittingTaskId(task.id)
    setSubmissionNotes('')
    setProofLink('')
    setAttachmentUrl(null)
    setAttachmentName(null)
    setSubmitError(null)
  }

  function closeSubmitPanel() {
    setSubmittingTaskId(null)
    setSubmissionNotes('')
    setProofLink('')
    setAttachmentUrl(null)
    setAttachmentName(null)
    setSubmitError(null)
  }

  // Handle File Selection and Upload
  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    try {
      setIsUploading(true)
      setSubmitError(null)
      const res = await uploadFile(file)
      setAttachmentUrl(res.file_url)
      setAttachmentName(res.filename)
    } catch (err) {
      setSubmitError(
        err instanceof ApiError ? err.message : 'Failed to upload image screenshot.',
      )
    } finally {
      setIsUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  function handleRemoveAttachment() {
    setAttachmentUrl(null)
    setAttachmentName(null)
  }

  async function handleSubmitWork(task: Task) {
    setSubmitPending(true)
    setSubmitError(null)
    try {
      await submitMyTask(task.id, {
        notes: submissionNotes.trim() || undefined,
        proof_link: proofLink.trim() || undefined,
        attachment_url: attachmentUrl || undefined,
      })
      refetch()
      closeSubmitPanel()
    } catch (err) {
      setSubmitError(
        err instanceof ApiError
          ? err.message
          : 'Could not submit this task. Please try again.',
      )
    } finally {
      setSubmitPending(false)
    }
  }

  function openLightbox(url: string, title?: string) {
    setLightboxImage(url)
    setLightboxTitle(title || 'Task Deliverable')
  }

  function closeLightbox() {
    setLightboxImage(null)
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-header__title">
            {isCompletedView ? 'Completed Tasks & Deliverables' : 'My Tasks'}
          </h2>
          <p className="page-header__subtext">
            {isCompletedView
              ? 'All assignments you have completed and submitted with proof deliverables and feedback.'
              : 'Everything assigned to you, with priority, due dates, and proof deliverables.'}
          </p>
        </div>
      </div>

      <div className="filter-bar">
        <div className="filter-bar__field">
          <label htmlFor="status-filter">Status</label>
          <select
            id="status-filter"
            className="form-select"
            value={filter}
            onChange={(e) => handleFilterChange(e.target.value as StatusFilter)}
          >
            {FILTER_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {updateError && (
        <div className="task-list__error" role="alert">
          {updateError}
        </div>
      )}

      <AsyncState
        status={status}
        error={error}
        isEmpty={filteredTasks.length === 0}
        emptyTitle={
          isCompletedView
            ? 'No completed tasks yet'
            : filter === 'all'
            ? 'No tasks assigned yet'
            : 'No tasks match this filter'
        }
        emptyDescription={
          isCompletedView
            ? 'Tasks you complete and submit will show up here.'
            : filter === 'all'
            ? 'Tasks your manager assigns to you will show up here.'
            : undefined
        }
      >
        <div className="task-list">
          {filteredTasks.map((task) => {
            const submission = task.latest_submission
            return (
              <article key={task.id} className="task-card">
                <div className="task-card__main">
                  <div className="task-card__top">
                    <h3 className="task-card__title">{task.title}</h3>
                    <div className="task-card__badges">
                      <PriorityBadge priority={task.priority} />
                      <StatusBadge status={task.status} isOverdue={task.is_overdue} />
                      <DueDateBadge dueDate={task.due_date} status={task.status} />
                    </div>
                  </div>
                  {task.description && <p className="task-card__desc">{task.description}</p>}
                  <div className="task-card__meta">
                    <span>Assigned: {formatDate(task.assigned_date)}</span>
                  </div>
                  {task.blocker_note && (
                    <p className="task-card__blocker">Blocker: {task.blocker_note}</p>
                  )}

                  {/* If task is completed and has a submission, show deliverable details */}
                  {task.status === 'completed' && submission && (
                    <div className="task-deliverable-card">
                      <div className="task-deliverable-header">
                        <FileCheck size={14} style={{ color: 'var(--color-success)' }} />
                        <span>Submitted Deliverable</span>
                      </div>
                      {submission.notes && (
                        <p className="task-deliverable-notes">“{submission.notes}”</p>
                      )}
                      <div className="task-deliverable-attachments">
                        {submission.attachment_url && (
                          <div
                            className="task-deliverable-thumb-wrap"
                            onClick={() =>
                              openLightbox(submission.attachment_url!, `Deliverable: ${task.title}`)
                            }
                            title="Click to view full screenshot"
                          >
                            <img
                              src={getAttachmentUrl(submission.attachment_url)}
                              alt="Submission screenshot"
                              className="task-deliverable-thumb"
                            />
                            <div className="task-deliverable-thumb-overlay">
                              <ImageIcon size={14} />
                              <span>View Image</span>
                            </div>
                          </div>
                        )}

                        {submission.proof_link && (
                          <a
                            href={submission.proof_link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="task-deliverable-link-chip"
                            title={submission.proof_link}
                          >
                            <LinkIcon size={13} />
                            <span>{formatDeliverableLink(submission.proof_link).label}</span>
                            <ExternalLink size={12} />
                          </a>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Submission Form Panel */}
                  {submittingTaskId === task.id && (
                    <div className="task-card__submit-panel">
                      <div className="task-submit-panel-title">
                        <CheckCircle2 size={16} style={{ color: 'var(--color-success)' }} />
                        <span>Submit Completed Work &amp; Deliverables</span>
                      </div>

                      {/* Notes Textarea */}
                      <label htmlFor={`submit-notes-${task.id}`}>
                        Notes for your manager <span className="task-card__optional">(optional)</span>
                      </label>
                      <textarea
                        id={`submit-notes-${task.id}`}
                        className="form-textarea"
                        rows={2}
                        value={submissionNotes}
                        onChange={(e) => setSubmissionNotes(e.target.value)}
                        disabled={submitPending || isUploading}
                        placeholder="Explain what was accomplished, approach taken, or key notes..."
                      />

                      {/* Deliverable Proof Link Input */}
                      <label htmlFor={`submit-link-${task.id}`}>
                        Deliverable / Proof Link <span className="task-card__optional">(Canva, Figma, GitHub, Google Drive, Loom)</span>
                      </label>
                      <div className="task-submit-input-wrap">
                        <LinkIcon size={14} className="task-submit-input-icon" />
                        <input
                          id={`submit-link-${task.id}`}
                          type="url"
                          className="form-input task-submit-link-input"
                          placeholder="https://www.canva.com/design/... or https://figma.com/... or https://github.com/..."
                          value={proofLink}
                          onChange={(e) => setProofLink(e.target.value)}
                          disabled={submitPending || isUploading}
                        />
                      </div>

                      {/* Screenshot / Image Upload */}
                      <label>
                        Attach Screenshot / Output Image <span className="task-card__optional">(PNG, JPG, WebP, PDF)</span>
                      </label>
                      <input
                        type="file"
                        ref={fileInputRef}
                        onChange={handleFileSelect}
                        accept="image/*,.pdf"
                        style={{ display: 'none' }}
                      />

                      {attachmentUrl ? (
                        <div className="task-submit-uploaded-preview">
                          <div
                            className="task-submit-thumb"
                            onClick={() => openLightbox(attachmentUrl, 'Uploaded Screenshot')}
                          >
                            <img
                              src={getAttachmentUrl(attachmentUrl)}
                              alt="Upload preview"
                            />
                          </div>
                          <div className="task-submit-file-info">
                            <span className="task-submit-filename">{attachmentName || 'Screenshot attached'}</span>
                            <span className="task-submit-file-status">Ready to submit</span>
                          </div>
                          <button
                            type="button"
                            className="task-submit-remove-btn"
                            onClick={handleRemoveAttachment}
                            title="Remove attachment"
                            disabled={submitPending}
                          >
                            <X size={14} />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="task-submit-upload-btn"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={isUploading || submitPending}
                        >
                          <UploadCloud size={16} />
                          <span>{isUploading ? 'Uploading Image...' : 'Click to Upload Screenshot / Image'}</span>
                        </button>
                      )}

                      {submitError && (
                        <p className="task-card__submit-error" role="alert">
                          {submitError}
                        </p>
                      )}

                      <div className="task-card__submit-panel-actions">
                        <button
                          type="button"
                          className="btn btn--ghost"
                          onClick={closeSubmitPanel}
                          disabled={submitPending || isUploading}
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          className="btn btn--primary"
                          onClick={() => handleSubmitWork(task)}
                          disabled={submitPending || isUploading}
                        >
                          {submitPending ? 'Submitting Work…' : 'Submit completed work'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="task-card__actions">
                  <button
                    type="button"
                    className="btn btn--outline btn--sm"
                    onClick={() => setDiscussionTask(task)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                    }}
                    title="Open task discussion thread to ask questions, report blockers, or reply to manager"
                  >
                    <MessageSquare size={14} />
                    <span>Discussion &amp; Help</span>
                    {Boolean(task.comments_count && task.comments_count > 0) && (
                      <span className="task-comments-badge">{task.comments_count}</span>
                    )}
                  </button>

                  <label htmlFor={`status-${task.id}`} className="visually-hidden">
                    Update status for {task.title}
                  </label>
                  <select
                    id={`status-${task.id}`}
                    className="form-select"
                    value={task.status}
                    disabled={updatingId === task.id || submittingTaskId === task.id}
                    onChange={(e) => handleStatusChange(task, e.target.value as TaskStatus)}
                    title="Update task status (Pending, In Progress, Completed)"
                  >
                    {STATUS_UPDATE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  <Link
                    to={`/daily-updates?taskId=${task.id}`}
                    className="btn btn--ghost btn--sm"
                    style={{
                      textDecoration: 'none',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                  >
                    <CalendarClock size={14} />
                    Log Work
                  </Link>

                  {task.status !== 'completed' ? (
                    submittingTaskId !== task.id && (
                      <button
                        type="button"
                        className="btn btn--primary"
                        onClick={() => openSubmitPanel(task)}
                      >
                        Submit Deliverables
                      </button>
                    )
                  ) : (
                    <span className="task-card__done-note" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <CheckCircle2 size={13} style={{ color: 'var(--color-success)' }} />
                      Completed
                    </span>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      </AsyncState>

      {/* Task Discussion & Clarification Modal */}
      {discussionTask && (
        <TaskDiscussionModal
          task={discussionTask}
          isOpen={Boolean(discussionTask)}
          onClose={() => setDiscussionTask(null)}
          userRole="employee"
          onTaskUpdated={() => refetch()}
        />
      )}

      {/* Lightbox Modal */}
      <ImageModal
        imageUrl={lightboxImage}
        title={lightboxTitle}
        onClose={closeLightbox}
      />
    </div>
  )
}
