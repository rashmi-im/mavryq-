import { useState, useEffect, useRef, type FormEvent } from 'react'
import { getAttachmentUrl } from '@/utils/constants'
import {
  MessageSquare,
  Send,
  X,
  AlertOctagon,
  HelpCircle,
  Clock,
  RotateCcw,
  User,
  ShieldCheck,
  CheckCircle2,
  ExternalLink,
  Paperclip,
} from 'lucide-react'
import type { Task, TaskComment, Role } from '@/types'
import {
  getMyTaskComments,
  postMyTaskComment,
  getManagerTaskComments,
  postManagerTaskComment,
  rejectManagerTask,
  ApiError,
} from '@/services/api'
import { formatDate } from '@/utils/date'
import { formatDeliverableLink } from '@/utils/linkFormatter'
import './TaskDiscussionModal.css'

interface TaskDiscussionModalProps {
  task: Task
  isOpen: boolean
  onClose: () => void
  userRole: Role
  onTaskUpdated?: (updatedTask: Task) => void
}

export function TaskDiscussionModal({
  task,
  isOpen,
  onClose,
  userRole,
  onTaskUpdated,
}: TaskDiscussionModalProps) {
  const [comments, setComments] = useState<TaskComment[]>([])
  const [loading, setLoading] = useState(false)
  const [sending, setSending] = useState(false)
  const [message, setMessage] = useState('')
  const [isBlocker, setIsBlocker] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Manager Reject State
  const [showRejectForm, setShowRejectForm] = useState(false)
  const [rejectFeedback, setRejectFeedback] = useState('')
  const [rejecting, setRejecting] = useState(false)

  const messagesEndRef = useRef<HTMLDivElement>(null)

  const isManager = userRole === 'manager'

  useEffect(() => {
    if (isOpen) {
      loadComments()
    }
  }, [isOpen, task.id])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [comments])

  async function loadComments() {
    setLoading(true)
    setError(null)
    try {
      const data = isManager
        ? await getManagerTaskComments(task.id)
        : await getMyTaskComments(task.id)
      setComments(data)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load comments.')
    } finally {
      setLoading(false)
    }
  }

  async function handleSendMessage(e: FormEvent) {
    e.preventDefault()
    if (!message.trim() || sending) return

    setSending(true)
    setError(null)
    try {
      const newComment = isManager
        ? await postManagerTaskComment(task.id, { message: message.trim() })
        : await postMyTaskComment(task.id, { message: message.trim(), is_blocker: isBlocker })

      setComments((prev) => [...prev, newComment])
      setMessage('')
      setIsBlocker(false)

      if (isBlocker && onTaskUpdated) {
        onTaskUpdated({ ...task, blocker_note: message.trim() })
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to send message.')
    } finally {
      setSending(false)
    }
  }

  async function handleRejectSubmission(e: FormEvent) {
    e.preventDefault()
    if (!rejectFeedback.trim() || rejecting) return

    setRejecting(true)
    setError(null)
    try {
      const updated = await rejectManagerTask(task.id, { feedback: rejectFeedback.trim() })
      setShowRejectForm(false)
      setRejectFeedback('')
      await loadComments()
      onTaskUpdated?.(updated)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not request revision.')
    } finally {
      setRejecting(false)
    }
  }

  function handleQuickPrompt(text: string, flagBlocker = false) {
    setMessage(text)
    setIsBlocker(flagBlocker)
  }

  if (!isOpen) return null

  const sub = task.latest_submission
  const formattedLink = sub?.proof_link ? formatDeliverableLink(sub.proof_link) : null

  return (
    <div className="task-disc-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="task-disc-modal" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="task-disc-header">
          <div className="task-disc-header__left">
            <div className="task-disc-icon-badge">
              <MessageSquare size={18} />
            </div>
            <div>
              <div className="task-disc-header__meta">
                <span className={`task-disc-priority task-disc-priority--${task.priority}`}>
                  {task.priority.toUpperCase()}
                </span>
                <span className={`task-disc-status task-disc-status--${task.status}`}>
                  {task.status === 'in_progress' ? 'In Progress' : task.status}
                </span>
                {task.is_overdue && (
                  <span className="task-disc-overdue-tag">Overdue</span>
                )}
              </div>
              <h2 className="task-disc-title">{task.title}</h2>
            </div>
          </div>
          <button
            type="button"
            className="task-disc-close-btn"
            onClick={onClose}
            aria-label="Close conversation"
          >
            <X size={18} />
          </button>
        </div>

        {/* Task Details Strip */}
        <div className="task-disc-strip">
          <div className="task-disc-strip__item">
            <span className="task-disc-strip__label">Assignee:</span>
            <strong>{task.assignee?.full_name ?? 'Unassigned'}</strong>
          </div>
          <div className="task-disc-strip__item">
            <span className="task-disc-strip__label">Due Date:</span>
            <span>{task.due_date ? formatDate(task.due_date) : 'No deadline'}</span>
          </div>
          {task.description && (
            <div className="task-disc-strip__desc" title={task.description}>
              {task.description}
            </div>
          )}
        </div>

        {/* Blocker Alert Banner if active */}
        {task.blocker_note && (
          <div className="task-disc-blocker-banner">
            <AlertOctagon size={16} />
            <div>
              <strong>Active Blocker Flagged:</strong> “{task.blocker_note}”
            </div>
          </div>
        )}

        {/* Latest Submission Info if available */}
        {sub && (
          <div className="task-disc-sub-banner">
            <div className="task-disc-sub-header">
              <CheckCircle2 size={15} style={{ color: 'var(--color-success)' }} />
              <strong>Latest Deliverable Submission</strong>
              <span className="task-disc-sub-time">{formatDate(sub.submitted_at)}</span>
            </div>
            {sub.notes && <p className="task-disc-sub-notes">“{sub.notes}”</p>}
            <div className="task-disc-sub-links">
              {sub.attachment_url && (
                <a
                  href={getAttachmentUrl(sub.attachment_url)}
                  target="_blank"
                  rel="noreferrer"
                  className="task-disc-deliverable-btn"
                >
                  <Paperclip size={13} /> View Attached File
                </a>
              )}
              {formattedLink && (
                <a
                  href={sub.proof_link!}
                  target="_blank"
                  rel="noreferrer"
                  className="task-disc-deliverable-btn task-disc-deliverable-btn--link"
                >
                  <ExternalLink size={13} /> {formattedLink.label}
                </a>
              )}
            </div>

            {/* Manager Reject / Request Revision Action */}
            {isManager && !showRejectForm && (
              <button
                type="button"
                className="task-disc-reject-trigger-btn"
                onClick={() => setShowRejectForm(true)}
              >
                <RotateCcw size={13} /> Request Revision / Reject Work
              </button>
            )}
          </div>
        )}

        {/* Manager Rejection Feedback Box */}
        {isManager && showRejectForm && (
          <form className="task-disc-reject-form" onSubmit={handleRejectSubmission}>
            <div className="task-disc-reject-title">
              <RotateCcw size={15} />
              <span>Request Changes / Reopen Task</span>
            </div>
            <p className="task-disc-reject-help">
              Describe what needs to be fixed. The task status will flip back to <strong>In Progress</strong> and alert the employee.
            </p>
            <textarea
              required
              rows={2}
              value={rejectFeedback}
              onChange={(e) => setRejectFeedback(e.target.value)}
              placeholder="e.g. Please update the alignment on mobile and include Figma wireframes..."
              className="form-input"
              disabled={rejecting}
            />
            <div className="task-disc-reject-actions">
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => setShowRejectForm(false)}
                disabled={rejecting}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn--danger btn--sm"
                disabled={rejecting || !rejectFeedback.trim()}
              >
                {rejecting ? 'Reopening…' : 'Confirm Revision Request'}
              </button>
            </div>
          </form>
        )}

        {/* Message Stream */}
        <div className="task-disc-stream">
          {loading ? (
            <div className="task-disc-empty">Loading discussion…</div>
          ) : comments.length === 0 ? (
            <div className="task-disc-empty">
              <MessageSquare size={32} style={{ opacity: 0.3, marginBottom: '8px' }} />
              <div>No messages on this task yet.</div>
              <p style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', marginTop: '4px' }}>
                {isManager
                  ? 'Send guidance or instructions directly to the employee.'
                  : 'Ask a question, report an issue, or ask for help below.'}
              </p>
            </div>
          ) : (
            comments.map((c) => {
              const isRevision = c.message.startsWith('⚠️ [REVISION REQUESTED]')
              return (
                <div
                  key={c.id}
                  className={`task-disc-msg ${
                    c.is_manager ? 'task-disc-msg--manager' : 'task-disc-msg--employee'
                  } ${isRevision ? 'task-disc-msg--revision' : ''}`}
                >
                  <div className="task-disc-msg__avatar">
                    {c.is_manager ? <ShieldCheck size={14} /> : <User size={14} />}
                  </div>
                  <div className="task-disc-msg__bubble">
                    <div className="task-disc-msg__header">
                      <strong className="task-disc-msg__author">{c.user_name}</strong>
                      <span className="task-disc-msg__role">
                        {c.is_manager ? 'Manager' : 'Employee'}
                      </span>
                      <span className="task-disc-msg__time">{formatDate(c.created_at)}</span>
                    </div>
                    <div className="task-disc-msg__body">{c.message}</div>
                  </div>
                </div>
              )
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {error && <div className="form-error task-disc-error">{error}</div>}

        {/* Quick Helper Chips (for employees when stuck) */}
        {!isManager && (
          <div className="task-disc-chips">
            <button
              type="button"
              className="task-disc-chip"
              onClick={() =>
                handleQuickPrompt(
                  "I'm blocked on this task and need assistance with the technical requirements.",
                  true,
                )
              }
            >
              <AlertOctagon size={12} /> ✋ I'm Blocked / Need Help
            </button>
            <button
              type="button"
              className="task-disc-chip"
              onClick={() =>
                handleQuickPrompt(
                  'May I request an extension on this deadline due to scope adjustments?',
                  false,
                )
              }
            >
              <Clock size={12} /> ⏳ Request Extension
            </button>
            <button
              type="button"
              className="task-disc-chip"
              onClick={() =>
                handleQuickPrompt('Could you please clarify the deliverables expected for this task?', false)
              }
            >
              <HelpCircle size={12} /> 📝 Ask Clarification
            </button>
          </div>
        )}

        {/* Input Composer */}
        <form className="task-disc-input-wrap" onSubmit={handleSendMessage}>
          {!isManager && (
            <label className="task-disc-blocker-toggle">
              <input
                type="checkbox"
                checked={isBlocker}
                onChange={(e) => setIsBlocker(e.target.checked)}
              />
              <span>Flag as Active Blocker</span>
            </label>
          )}

          <div className="task-disc-input-row">
            <input
              type="text"
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={
                isManager
                  ? 'Send instruction, feedback, or reply to employee…'
                  : 'Type a question, update, or explanation to manager…'
              }
              className="form-input task-disc-input"
              disabled={sending}
            />
            <button
              type="submit"
              className="btn btn--primary task-disc-send-btn"
              disabled={sending || !message.trim()}
            >
              {sending ? 'Sending…' : <Send size={15} />}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
