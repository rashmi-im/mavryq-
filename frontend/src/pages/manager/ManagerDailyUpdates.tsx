import { useState, useEffect, useCallback, useMemo } from 'react'
import {
  CalendarClock,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Check,
  X,
  Filter,
  Calendar,
  User as UserIcon,
  ListChecks,
  Link as LinkIcon,
  ExternalLink,
  Image as ImageIcon,
} from 'lucide-react'

import { AsyncState } from '@/components/AsyncState'
import { ImageModal } from '@/components/ImageModal'
import {
  getManagerDailyUpdates,
  getManagerDailyUpdatesSummary,
  getEmployeeRoster,
  reviewDailyUpdate,
} from '@/services/api'
import { getAttachmentUrl } from '@/utils/constants'
import { formatDate } from '@/utils/date'
import { formatDeliverableLink } from '@/utils/linkFormatter'
import type {
  DailyUpdate,
  DailyUpdateSummary,
  EmployeeRosterEntry,
} from '@/types'
import './ManagerDailyUpdates.css'

export function ManagerDailyUpdates() {

  const [updates, setUpdates] = useState<DailyUpdate[]>([])
  const [summary, setSummary] = useState<DailyUpdateSummary | null>(null)
  const [roster, setRoster] = useState<EmployeeRosterEntry[]>([])
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)

  // Filters
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>('all')
  const [selectedStatus, setSelectedStatus] = useState<string>('pending')
  const [selectedDate, setSelectedDate] = useState<string>('')

  // Action Modal State
  const [activeModal, setActiveModal] = useState<{
    type: 'approve' | 'reject'
    item: DailyUpdate
  } | null>(null)
  const [modalFeedback, setModalFeedback] = useState<string>('')
  const [actionSubmitting, setActionSubmitting] = useState<boolean>(false)
  const [actionError, setActionError] = useState<string | null>(null)

  // Lightbox Image Preview
  const [lightboxImage, setLightboxImage] = useState<string | null>(null)
  const [lightboxTitle, setLightboxTitle] = useState<string>('Work Attachment')

  const openLightbox = (url: string, title?: string) => {
    setLightboxImage(url)
    setLightboxTitle(title || 'Work Attachment')
  }

  const closeLightbox = () => {
    setLightboxImage(null)
  }

  // Load Data
  const loadData = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const [updatesRes, summaryRes, rosterRes] = await Promise.all([
        getManagerDailyUpdates(),
        getManagerDailyUpdatesSummary(),
        getEmployeeRoster(),
      ])
      setUpdates(updatesRes)
      setSummary(summaryRes)
      setRoster(rosterRes)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to load team daily updates.'
      setError(message)
    } finally {
      setLoading(false)
    }

  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  // Filtered list
  const filteredUpdates = useMemo(() => {
    return updates.filter((item) => {
      if (selectedEmployeeId !== 'all' && String(item.user_id) !== selectedEmployeeId) {
        return false
      }
      if (selectedStatus !== 'all' && item.status !== selectedStatus) {
        return false
      }
      if (selectedDate && item.date !== selectedDate) {
        return false
      }
      return true
    })
  }, [updates, selectedEmployeeId, selectedStatus, selectedDate])

  // Open Review Modal
  const openReviewModal = (type: 'approve' | 'reject', item: DailyUpdate) => {
    setActiveModal({ type, item })
    setModalFeedback(type === 'reject' ? '' : 'Looks good, approved.')
    setActionError(null)
  }

  const closeReviewModal = () => {
    setActiveModal(null)
    setModalFeedback('')
    setActionError(null)
  }

  // Handle Review Submission (Approve / Reject)
  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeModal) return

    if (activeModal.type === 'reject' && !modalFeedback.trim()) {
      setActionError('Please specify the reason/feedback for rejection so the employee knows what to fix.')
      return
    }

    try {
      setActionSubmitting(true)
      setActionError(null)

      await reviewDailyUpdate(activeModal.item.id, {
        status: activeModal.type === 'approve' ? 'approved' : 'rejected',
        manager_feedback: modalFeedback.trim() || null,
      })

      closeReviewModal()
      await loadData()
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to submit review.'
      setActionError(message)
    } finally {
      setActionSubmitting(false)
    }

  }

  const statCards = [
    {
      id: 'pending',
      label: 'Pending Approvals',
      icon: Clock,
      iconType: 'pending',
      value: summary?.pending ?? 0,
    },
    {
      id: 'approved',
      label: 'Approved Updates',
      icon: CheckCircle2,
      iconType: 'approved',
      value: summary?.approved ?? 0,
    },
    {
      id: 'rejected',
      label: 'Rejected (Needs Rework)',
      icon: AlertTriangle,
      iconType: 'rejected',
      value: summary?.rejected ?? 0,
    },
    {
      id: 'total',
      label: 'Total Logs Submitted',
      icon: CalendarClock,
      iconType: 'total',
      value: summary?.total ?? 0,
    },
  ]

  return (
    <div className="manager-daily-page">
      {/* Header */}
      <div className="manager-daily__header">
        <div>
          <p className="eyebrow">Team Oversight</p>
          <h2 className="manager-daily__title">Team Daily Updates</h2>
          <p className="manager-daily__subtitle">
            Review and approve date-wise daily work logs submitted by employees. Send feedback for rework when required.
          </p>
        </div>
      </div>

      {/* Summary KPI Stats */}
      <div className="manager-daily__stats">
        {statCards.map((card) => {
          const Icon = card.icon
          return (
            <div className="daily-stat-card" key={card.id}>
              <div className={`daily-stat-card__icon daily-stat-card__icon--${card.iconType}`}>
                <Icon size={20} strokeWidth={2} />
              </div>
              <div>
                <p className="daily-stat-card__value">{card.value}</p>
                <p className="daily-stat-card__label">{card.label}</p>
              </div>
            </div>
          )
        })}
      </div>

      {/* Filters Bar */}
      <div className="manager-daily__filters">
        <div className="manager-daily__filters-left">
          {/* Employee Filter */}
          <div className="manager-daily__filter-group">
            <UserIcon size={14} className="text-muted" />
            <label className="manager-daily__filter-label">Employee:</label>
            <select
              className="manager-daily__select"
              value={selectedEmployeeId}
              onChange={(e) => setSelectedEmployeeId(e.target.value)}
            >
              <option value="all">All Employees ({roster.length})</option>
              {roster.map((emp) => (
                <option key={emp.id} value={String(emp.id)}>
                  {emp.full_name} {emp.department ? `(${emp.department})` : ''}{!emp.is_active ? ' (Former / Deactivated)' : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div className="manager-daily__filter-group">
            <Filter size={14} className="text-muted" />
            <label className="manager-daily__filter-label">Status:</label>
            <select
              className="manager-daily__select"
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending Review ({summary?.pending ?? 0})</option>
              <option value="approved">Approved ({summary?.approved ?? 0})</option>
              <option value="rejected">Rejected ({summary?.rejected ?? 0})</option>
            </select>
          </div>

          {/* Date Filter */}
          <div className="manager-daily__filter-group">
            <Calendar size={14} className="text-muted" />
            <label className="manager-daily__filter-label">Date:</label>
            <input
              type="date"
              className="manager-daily__input"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
            />
            {selectedDate && (
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => setSelectedDate('')}
                style={{ padding: '0.2rem 0.5rem', fontSize: '0.7rem' }}
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
          Showing <strong>{filteredUpdates.length}</strong> updates
        </div>
      </div>

      {/* Review Cards Queue */}
      <AsyncState
        status={loading ? 'loading' : error ? 'error' : 'success'}
        error={error}
        isEmpty={filteredUpdates.length === 0}
        emptyTitle={
          selectedStatus === 'pending'
            ? 'No pending daily updates awaiting review'
            : 'No daily updates found'
        }
        emptyDescription={
          selectedStatus === 'pending'
            ? '🎉 Great job! No pending daily updates awaiting your review right now.'
            : 'Try adjusting your employee or status filter.'
        }
      >

        <div className="manager-daily__list">
          {filteredUpdates.map((item) => {
            const isPending = item.status === 'pending'
            const isRejected = item.status === 'rejected'
            const isApproved = item.status === 'approved'

            const initials = item.employee_name
              .split(' ')
              .map((n) => n[0])
              .join('')
              .toUpperCase()
              .slice(0, 2)

            return (
              <div key={item.id} className={`review-card review-card--${item.status}`}>
                <div className="review-card__header">
                  <div className="review-card__user-info">
                    <div className="review-card__avatar">{initials}</div>
                    <div>
                      <div className="review-card__user-name">{item.employee_name}</div>
                      {item.employee_email && (
                        <div className="review-card__user-email">{item.employee_email}</div>
                      )}
                    </div>
                  </div>

                  <div className="review-card__meta">
                    {item.task_title && (
                      <div className="review-card__hours" style={{ background: 'var(--color-info-soft)', color: 'var(--navy-900)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <ListChecks size={13} />
                        Task: {item.task_title}
                      </div>
                    )}

                    <div className="review-card__date">
                      <Calendar size={13} />
                      Work Date: {formatDate(item.date)}
                    </div>

                    <span className={`badge badge-status--${item.status}`}>
                      {isPending && 'Pending Review'}
                      {isApproved && 'Approved'}
                      {isRejected && 'Rejected'}
                    </span>
                  </div>
                </div>

                {/* Work Log Body */}
                <div className="review-card__body">{item.description}</div>

                {/* Submitted Attachments & Proof Links */}
                {(item.attachment_url || item.proof_link) && (
                  <div className="review-card__attachments" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
                    {item.attachment_url && (
                      <div
                        className="daily-item__thumb-wrap"
                        onClick={() =>
                          openLightbox(
                            item.attachment_url!,
                            `Work Output: ${item.employee_name} (${formatDate(item.date)})`,
                          )
                        }
                        title="Click to view full screenshot"
                        style={{
                          width: '72px',
                          height: '52px',
                          borderRadius: '6px',
                          overflow: 'hidden',
                          border: '1px solid var(--color-border)',
                          cursor: 'pointer',
                          position: 'relative',
                        }}
                      >
                        <img
                          src={getAttachmentUrl(item.attachment_url)}
                          alt="Submitted attachment"
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                        <div
                          style={{
                            position: 'absolute',
                            inset: 0,
                            background: 'rgba(11, 17, 44, 0.7)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '2px',
                            color: '#fff',
                            fontSize: '0.65rem',
                            fontWeight: 600,
                            opacity: 0.9,
                          }}
                        >
                          <ImageIcon size={13} />
                          <span>View</span>
                        </div>
                      </div>
                    )}

                    {item.proof_link && (
                      <a
                        href={item.proof_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="task-deliverable-link-chip"
                        title={item.proof_link}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.4rem',
                          padding: '0.4rem 0.75rem',
                          background: 'var(--color-surface)',
                          border: '1px solid var(--color-border)',
                          borderRadius: '6px',
                          color: 'var(--brass-400, #d4a574)',
                          fontSize: '0.78rem',
                          fontWeight: 600,
                          textDecoration: 'none',
                          maxWidth: '280px',
                        }}
                      >
                        <LinkIcon size={13} />
                        <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {formatDeliverableLink(item.proof_link).label}
                        </span>
                        <ExternalLink size={12} />
                      </a>
                    )}
                  </div>
                )}

                {/* Feedback Remark Banner */}
                {isRejected && item.manager_feedback && (
                  <div className="review-card__feedback review-card__feedback--rejected">
                    <strong>Rejection Feedback Provided to Employee:</strong>
                    <span>“{item.manager_feedback}”</span>
                  </div>
                )}

                {isApproved && item.manager_feedback && (
                  <div className="review-card__feedback review-card__feedback--approved">
                    <strong>Manager Note:</strong>
                    <span>“{item.manager_feedback}”</span>
                  </div>
                )}

                {/* Footer & Actions */}
                <div className="review-card__footer">
                  <span className="review-card__timestamp">
                    Submitted: {formatDate(item.created_at)}
                    {item.reviewed_at && ` • Reviewed: ${formatDate(item.reviewed_at)}`}
                  </span>

                  <div className="review-card__actions">
                    {/* Action buttons */}
                    <button
                      type="button"
                      className="btn btn--approve btn--sm"
                      onClick={() => openReviewModal('approve', item)}
                    >
                      <Check size={14} />
                      {isApproved ? 'Update Approval' : 'Approve'}
                    </button>

                    <button
                      type="button"
                      className="btn btn--reject btn--sm"
                      onClick={() => openReviewModal('reject', item)}
                    >
                      <X size={14} />
                      {isRejected ? 'Edit Rejection Reason' : 'Reject (Needs Rework)'}
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </AsyncState>

      {/* Review Modal Dialog */}
      {activeModal && (
        <div className="modal-overlay" onClick={closeReviewModal}>
          <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>
                {activeModal.type === 'approve' ? (
                  <>
                    <CheckCircle2 size={18} style={{ color: 'var(--color-success)' }} />
                    Approve Daily Work Log
                  </>
                ) : (
                  <>
                    <AlertTriangle size={18} style={{ color: 'var(--color-danger)' }} />
                    Reject Work Log &amp; Request Rework
                  </>
                )}
              </h3>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={closeReviewModal}
                style={{ padding: '0.2rem 0.4rem' }}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleReviewSubmit}>
              <div className="modal-body">
                <div style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)' }}>
                  <strong>Employee:</strong> {activeModal.item.employee_name} •{' '}
                  <strong>Date:</strong> {formatDate(activeModal.item.date)}
                </div>

                {activeModal.type === 'reject' && (
                  <div
                    style={{
                      fontSize: '0.8rem',
                      background: 'var(--color-danger-soft)',
                      color: '#991b1b',
                      padding: '0.5rem 0.75rem',
                      borderRadius: '4px',
                    }}
                  >
                    The employee will be alerted with your feedback reason and prompted to edit and resubmit their details for this date.
                  </div>
                )}

                {/* Modal View of submitted deliverables */}
                {(activeModal.item.attachment_url || activeModal.item.proof_link) && (
                  <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', background: 'var(--color-surface-sunken)', padding: '0.5rem 0.75rem', borderRadius: '6px' }}>
                    {activeModal.item.attachment_url && (
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={() =>
                          openLightbox(
                            activeModal.item.attachment_url!,
                            `Work Output: ${activeModal.item.employee_name}`,
                          )
                        }
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.75rem' }}
                      >
                        <ImageIcon size={14} />
                        View Attached Screenshot
                      </button>
                    )}
                    {activeModal.item.proof_link && (
                      <a
                        href={activeModal.item.proof_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn--ghost btn--sm"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.75rem', textDecoration: 'none' }}
                      >
                        <LinkIcon size={14} />
                        Open Deliverable Link <ExternalLink size={11} />
                      </a>
                    )}
                  </div>
                )}

                <div>
                  <label
                    style={{
                      display: 'block',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      marginBottom: '0.35rem',
                      color: 'var(--color-text-primary)',
                    }}
                  >
                    {activeModal.type === 'reject'
                      ? 'Rejection Reason / Rework Instructions (Required):'
                      : 'Approval Note / Feedback (Optional):'}
                  </label>
                  <textarea
                    className="modal-textarea"
                    placeholder={
                      activeModal.type === 'reject'
                        ? 'e.g. Please specify the tickets completed and add clarity on the QA testing status...'
                        : 'e.g. Great progress on the deliverables today!'
                    }
                    value={modalFeedback}
                    onChange={(e) => setModalFeedback(e.target.value)}
                    required={activeModal.type === 'reject'}
                    disabled={actionSubmitting}
                  />
                </div>

                {actionError && (
                  <div
                    style={{
                      color: 'var(--color-danger)',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                    }}
                  >
                    {actionError}
                  </div>
                )}
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={closeReviewModal}
                  disabled={actionSubmitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`btn ${activeModal.type === 'approve' ? 'btn--approve' : 'btn--reject'}`}
                  disabled={actionSubmitting}
                >
                  {actionSubmitting
                    ? 'Processing...'
                    : activeModal.type === 'approve'
                    ? 'Confirm Approval'
                    : 'Confirm Rejection'}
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
        onClose={closeLightbox}
      />
    </div>
  )
}
