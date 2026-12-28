import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  CalendarClock,
  Clock,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Send,
  Calendar,
  Info,
  CheckCircle,
  XCircle,
  FileEdit,
  ListChecks,
  Link as LinkIcon,
  UploadCloud,
  X,
  ExternalLink,
  Image as ImageIcon,
} from 'lucide-react'
import { AsyncState } from '@/components/AsyncState'
import { ImageModal } from '@/components/ImageModal'
import {
  getMyDailyUpdates,
  getMyDailyUpdatesSummary,
  getMyTasks,
  createDailyUpdate,
  updateDailyUpdate,
  uploadFile,
  ApiError,
} from '@/services/api'
import { formatDate } from '@/utils/date'
import { formatDeliverableLink } from '@/utils/linkFormatter'
import { getAttachmentUrl } from '@/utils/constants'
import type { DailyUpdate, DailyUpdateStatus, DailyUpdateSummary, Task } from '@/types'
import './DailyUpdates.css'

function getTodayString(): string {
  const d = new Date()
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function DailyUpdates() {
  const [searchParams] = useSearchParams()
  const queryTaskId = searchParams.get('taskId')

  const [updates, setUpdates] = useState<DailyUpdate[]>([])
  const [summary, setSummary] = useState<DailyUpdateSummary | null>(null)
  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)

  // Form State
  const [selectedDate, setSelectedDate] = useState<string>(getTodayString())
  const [selectedTaskId, setSelectedTaskId] = useState<string>(queryTaskId || '')
  const [description, setDescription] = useState<string>('')
  const [proofLink, setProofLink] = useState<string>('')
  const [attachmentUrl, setAttachmentUrl] = useState<string | null>(null)
  const [attachmentName, setAttachmentName] = useState<string | null>(null)
  const [isUploading, setIsUploading] = useState<boolean>(false)
  const [formSubmitting, setFormSubmitting] = useState<boolean>(false)
  const [formFeedback, setFormFeedback] = useState<{
    type: 'success' | 'error'
    message: string
  } | null>(null)

  // Lightbox Image Preview Modal
  const [lightboxImage, setLightboxImage] = useState<string | null>(null)
  const [lightboxTitle, setLightboxTitle] = useState<string>('Work Attachment')

  const fileInputRef = useRef<HTMLInputElement | null>(null)

  // Filter tab: 'all' | 'pending' | 'approved' | 'rejected'
  const [activeTab, setActiveTab] = useState<'all' | DailyUpdateStatus>('all')

  // Load Data
  const loadData = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const [updatesRes, summaryRes, tasksRes] = await Promise.all([
        getMyDailyUpdates(),
        getMyDailyUpdatesSummary(),
        getMyTasks(),
      ])
      setUpdates(updatesRes)
      setSummary(summaryRes)
      setTasks(tasksRes)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to load daily updates.'
      setError(message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  // If query param changes, update selectedTaskId
  useEffect(() => {
    if (queryTaskId) {
      setSelectedTaskId(queryTaskId)
    }
  }, [queryTaskId])

  // Check if an existing update matches the selectedDate and selectedTaskId
  const existingUpdateForDate = useMemo(() => {
    return (
      updates.find((u) => {
        const matchesDate = u.date === selectedDate
        const matchesTask = selectedTaskId
          ? String(u.task_id) === selectedTaskId
          : u.task_id === null || u.task_id === undefined
        return matchesDate && matchesTask
      }) || null
    )
  }, [updates, selectedDate, selectedTaskId])

  // Populate form fields from existing record (if any)
  useEffect(() => {
    if (existingUpdateForDate) {
      setDescription(existingUpdateForDate.description)
      setProofLink(existingUpdateForDate.proof_link || '')
      setAttachmentUrl(existingUpdateForDate.attachment_url || null)
      setAttachmentName(existingUpdateForDate.attachment_url ? 'Attached screenshot' : null)
    } else {
      setDescription('')
      setProofLink('')
      setAttachmentUrl(null)
      setAttachmentName(null)
    }
    setFormFeedback(null)
  }, [existingUpdateForDate, selectedDate, selectedTaskId])

  // Handle File Upload
  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    try {
      setIsUploading(true)
      setFormFeedback(null)
      const res = await uploadFile(file)
      setAttachmentUrl(res.file_url)
      setAttachmentName(res.filename)
    } catch (err) {
      setFormFeedback({
        type: 'error',
        message: err instanceof ApiError ? err.message : 'Failed to upload screenshot.',
      })
    } finally {
      setIsUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  function handleRemoveAttachment() {
    setAttachmentUrl(null)
    setAttachmentName(null)
  }

  // Handle Form Submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!description.trim()) {
      setFormFeedback({ type: 'error', message: 'Please provide a work description.' })
      return
    }

    const taskIdNum = selectedTaskId ? parseInt(selectedTaskId, 10) : null

    try {
      setFormSubmitting(true)
      setFormFeedback(null)

      if (existingUpdateForDate) {
        // If rejected or pending, update it
        await updateDailyUpdate(existingUpdateForDate.id, {
          task_id: taskIdNum,
          description: description.trim(),
          hours_spent: null,
          attachment_url: attachmentUrl || null,
          proof_link: proofLink.trim() || null,
        })
        setFormFeedback({
          type: 'success',
          message:
            existingUpdateForDate.status === 'rejected'
              ? 'Update resubmitted successfully! It is now pending manager review.'
              : 'Daily update updated successfully!',
        })
      } else {
        // Create new
        await createDailyUpdate({
          date: selectedDate,
          task_id: taskIdNum,
          description: description.trim(),
          hours_spent: null,
          attachment_url: attachmentUrl || null,
          proof_link: proofLink.trim() || null,
        })
        setFormFeedback({
          type: 'success',
          message: 'Daily update submitted successfully! Pending manager review.',
        })
      }

      await loadData()
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to submit daily update.'
      setFormFeedback({
        type: 'error',
        message,
      })
    } finally {
      setFormSubmitting(false)
    }
  }

  // Quick edit a past record
  const handleEditPastRecord = (item: DailyUpdate) => {
    setSelectedDate(item.date)
    setSelectedTaskId(item.task_id ? String(item.task_id) : '')
    setDescription(item.description)
    setProofLink(item.proof_link || '')
    setAttachmentUrl(item.attachment_url || null)
    setAttachmentName(item.attachment_url ? 'Attached screenshot' : null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function openLightbox(url: string, title?: string) {
    setLightboxImage(url)
    setLightboxTitle(title || 'Work Log Attachment')
  }

  function closeLightbox() {
    setLightboxImage(null)
  }

  // Filtered list
  const filteredUpdates = useMemo(() => {
    if (activeTab === 'all') return updates
    return updates.filter((u) => u.status === activeTab)
  }, [updates, activeTab])

  const statCards = [
    {
      id: 'total',
      label: 'Total Submitted',
      icon: CalendarClock,
      iconType: 'total',
      value: summary?.total ?? 0,
    },
    {
      id: 'pending',
      label: 'Pending Review',
      icon: Clock,
      iconType: 'pending',
      value: summary?.pending ?? 0,
    },
    {
      id: 'approved',
      label: 'Approved',
      icon: CheckCircle2,
      iconType: 'approved',
      value: summary?.approved ?? 0,
    },
    {
      id: 'rejected',
      label: 'Rejected (Needs Fix)',
      icon: AlertTriangle,
      iconType: 'rejected',
      value: summary?.rejected ?? 0,
    },
  ]

  const isApproved = existingUpdateForDate?.status === 'approved'
  const isRejected = existingUpdateForDate?.status === 'rejected'
  const isPending = existingUpdateForDate?.status === 'pending'

  return (
    <div className="daily-updates-page">
      {/* Header */}
      <div className="daily-updates__header">
        <div>
          <p className="eyebrow">Work Log & Tracking</p>
          <h2 className="daily-updates__title">Daily Updates</h2>
          <p className="daily-updates__subtitle">
            Log your daily accomplishments against assigned tasks, track manager approvals, and address rework feedback.
          </p>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="daily-updates__stats">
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

      {/* Main Grid: Entry Form + History List */}
      <div className="daily-updates__grid">
        {/* Left Column: Submission Form */}
        <section className="daily-form-card">
          <div className="daily-form-card__header">
            <h3>
              <Calendar size={18} />
              {existingUpdateForDate ? 'Work Log Details' : 'Log Today’s Work'}
            </h3>
            {existingUpdateForDate && (
              <span className={`badge badge-status--${existingUpdateForDate.status}`}>
                {existingUpdateForDate.status === 'pending' && 'Under Review'}
                {existingUpdateForDate.status === 'approved' && 'Approved'}
                {existingUpdateForDate.status === 'rejected' && 'Rejected'}
              </span>
            )}
          </div>

          {/* Rejection Alert Banner */}
          {isRejected && (
            <div className="daily-alert daily-alert--rejected">
              <AlertTriangle size={18} className="daily-alert__icon" />
              <div>
                <div className="daily-alert__title">
                  Rejected by {existingUpdateForDate.reviewer_name || 'Manager'}
                </div>
                <div>
                  <strong>Reason:</strong> “{existingUpdateForDate.manager_feedback || 'Needs revision'}”
                </div>
                <div style={{ marginTop: '4px', fontSize: '0.75rem', opacity: 0.9 }}>
                  Please modify your description below and click <strong>Resubmit for Approval</strong>.
                </div>
              </div>
            </div>
          )}

          {/* Approved Info Banner */}
          {isApproved && (
            <div className="daily-alert daily-alert--approved">
              <CheckCircle size={18} className="daily-alert__icon" />
              <div>
                <div className="daily-alert__title">Work Log Approved</div>
                <div>
                  Approved by {existingUpdateForDate.reviewer_name || 'Manager'}.
                  {existingUpdateForDate.manager_feedback && (
                    <span style={{ display: 'block', marginTop: '2px' }}>
                      Remark: “{existingUpdateForDate.manager_feedback}”
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Pending Info Banner */}
          {isPending && (
            <div className="daily-alert daily-alert--pending">
              <Info size={18} className="daily-alert__icon" />
              <div>
                <div className="daily-alert__title">Under Manager Review</div>
                <div>
                  Your submission for this task/date is awaiting manager approval. You can make adjustments anytime before review.
                </div>
              </div>
            </div>
          )}

          {/* Success / Error Messages */}
          {formFeedback && (
            <div
              className={`daily-alert ${
                formFeedback.type === 'success' ? 'daily-alert--approved' : 'daily-alert--rejected'
              }`}
            >
              {formFeedback.type === 'success' ? (
                <CheckCircle size={16} className="daily-alert__icon" />
              ) : (
                <XCircle size={16} className="daily-alert__icon" />
              )}
              <div>{formFeedback.message}</div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="daily-form">
            <div className="daily-form__group">
              <label className="daily-form__label">Select Date</label>
              <input
                type="date"
                className="daily-form__input"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                max={getTodayString()}
                disabled={formSubmitting}
                required
              />
            </div>

            {/* Task Selector */}
            <div className="daily-form__group">
              <label className="daily-form__label">
                <span>Select Assigned Task</span>
                <span style={{ fontSize: '0.75rem', fontWeight: 400, color: 'var(--color-text-muted)' }}>
                  (Optional)
                </span>
              </label>
              <select
                className="daily-form__select"
                value={selectedTaskId}
                onChange={(e) => setSelectedTaskId(e.target.value)}
                disabled={isApproved || formSubmitting}
              >
                <option value="">-- General / Non-task work --</option>
                {tasks.map((t) => (
                  <option key={t.id} value={String(t.id)}>
                    {t.title} ({t.priority.toUpperCase()} • {t.status.replace('_', ' ')})
                  </option>
                ))}
              </select>
            </div>

            <div className="daily-form__group">
              <label className="daily-form__label">
                <span>Work Description & Key Accomplishments</span>
                <span style={{ fontSize: '0.75rem', fontWeight: 400, color: 'var(--color-text-muted)' }}>
                  (Required)
                </span>
              </label>
              <textarea
                className="daily-form__textarea"
                rows={4}
                placeholder="Detail what tasks you completed today against this assignment, key progress, blocker resolutions, or client communications..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={isApproved || formSubmitting}
                required
              />
            </div>

            {/* Deliverable Proof Link */}
            <div className="daily-form__group">
              <label className="daily-form__label">
                <span>Deliverable / Proof Link</span>
                <span style={{ fontSize: '0.75rem', fontWeight: 400, color: 'var(--color-text-muted)' }}>
                  (Optional — Canva, Figma, GitHub, Google Drive, Loom)
                </span>
              </label>
              <div className="daily-submit-input-wrap">
                <LinkIcon size={14} className="daily-submit-input-icon" />
                <input
                  type="url"
                  className="daily-form__input daily-submit-link-input"
                  placeholder="https://www.canva.com/design/... or https://figma.com/... or https://github.com/..."
                  value={proofLink}
                  onChange={(e) => setProofLink(e.target.value)}
                  disabled={isApproved || formSubmitting}
                />
              </div>
            </div>

            {/* Screenshot / Output Image Upload */}
            <div className="daily-form__group">
              <label className="daily-form__label">
                <span>Attach Screenshot / Output Image</span>
                <span style={{ fontSize: '0.75rem', fontWeight: 400, color: 'var(--color-text-muted)' }}>
                  (Optional — PNG, JPG, WebP, PDF)
                </span>
              </label>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileSelect}
                accept="image/*,.pdf"
                style={{ display: 'none' }}
                disabled={isApproved || formSubmitting}
              />

              {attachmentUrl ? (
                <div className="daily-submit-uploaded-preview">
                  <div
                    className="daily-submit-thumb"
                    onClick={() => openLightbox(attachmentUrl, 'Uploaded Screenshot')}
                    title="Click to zoom screenshot"
                  >
                    <img
                      src={getAttachmentUrl(attachmentUrl)}
                      alt="Upload preview"
                    />
                  </div>
                  <div className="daily-submit-file-info">
                    <span className="daily-submit-filename">{attachmentName || 'Screenshot attached'}</span>
                    <span className="daily-submit-file-status">Ready to submit</span>
                  </div>
                  {!isApproved && (
                    <button
                      type="button"
                      className="daily-submit-remove-btn"
                      onClick={handleRemoveAttachment}
                      title="Remove attachment"
                      disabled={formSubmitting}
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
              ) : (
                !isApproved && (
                  <button
                    type="button"
                    className="daily-submit-upload-btn"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploading || formSubmitting}
                  >
                    <UploadCloud size={16} />
                    <span>{isUploading ? 'Uploading Screenshot...' : 'Click to Upload Screenshot / Image'}</span>
                  </button>
                )
              )}
            </div>

            {!isApproved && (
              <div className="daily-form__actions">
                <button
                  type="submit"
                  className="btn btn--primary"
                  disabled={formSubmitting || !description.trim()}
                >
                  {formSubmitting ? (
                    'Submitting...'
                  ) : isRejected ? (
                    <>
                      <RotateCcw size={15} />
                      Resubmit for Approval
                    </>
                  ) : existingUpdateForDate ? (
                    <>
                      <Send size={15} />
                      Update Submission
                    </>
                  ) : (
                    <>
                      <Send size={15} />
                      Submit Daily Update
                    </>
                  )}
                </button>
              </div>
            )}
          </form>
        </section>

        {/* Right Column: Submission History */}
        <section className="daily-history-card">
          <div className="daily-history__header">
            <h3>
              <CalendarClock size={18} />
              Submission History
            </h3>

            {/* Filter Tabs */}
            <div className="daily-filter-tabs">
              <button
                type="button"
                className={`daily-filter-tab ${activeTab === 'all' ? 'daily-filter-tab--active' : ''}`}
                onClick={() => setActiveTab('all')}
              >
                All ({updates.length})
              </button>
              <button
                type="button"
                className={`daily-filter-tab ${
                  activeTab === 'pending' ? 'daily-filter-tab--active' : ''
                }`}
                onClick={() => setActiveTab('pending')}
              >
                Pending ({summary?.pending ?? 0})
              </button>
              <button
                type="button"
                className={`daily-filter-tab ${
                  activeTab === 'approved' ? 'daily-filter-tab--active' : ''
                }`}
                onClick={() => setActiveTab('approved')}
              >
                Approved ({summary?.approved ?? 0})
              </button>
              <button
                type="button"
                className={`daily-filter-tab ${
                  activeTab === 'rejected' ? 'daily-filter-tab--active' : ''
                }`}
                onClick={() => setActiveTab('rejected')}
              >
                Rejected ({summary?.rejected ?? 0})
              </button>
            </div>
          </div>

          <AsyncState
            status={loading ? 'loading' : error ? 'error' : 'success'}
            error={error}
            isEmpty={filteredUpdates.length === 0}
            emptyTitle={
              activeTab === 'all'
                ? 'No daily updates submitted yet'
                : `No ${activeTab} updates found`
            }
            emptyDescription={
              activeTab === 'all'
                ? 'Select an assigned task, date, and fill your work log on the left to submit.'
                : undefined
            }
          >
            <div className="daily-history-list">
              {filteredUpdates.map((item) => {
                const itemIsRejected = item.status === 'rejected'
                const itemIsApproved = item.status === 'approved'
                const isSelected = item.date === selectedDate

                return (
                  <div
                    key={item.id}
                    className={`daily-item daily-item--${item.status} ${
                      isSelected ? 'daily-item--selected' : ''
                    }`}
                  >
                    <div className="daily-item__top">
                      <div className="daily-item__date-wrap">
                        <span className="daily-item__date">{formatDate(item.date)}</span>
                        {item.date === getTodayString() && (
                          <span className="badge badge--neutral" style={{ fontSize: '0.65rem' }}>
                            Today
                          </span>
                        )}
                      </div>

                      <span className={`badge badge-status--${item.status}`}>
                        {item.status === 'pending' && 'Pending Review'}
                        {item.status === 'approved' && 'Approved'}
                        {item.status === 'rejected' && 'Rejected'}
                      </span>
                    </div>

                    {/* Linked Task Badge */}
                    {item.task_title && (
                      <div className="daily-item__task-badge">
                        <ListChecks size={13} />
                        Assigned Task: {item.task_title}
                      </div>
                    )}

                    <p className="daily-item__desc">{item.description}</p>

                    {/* Attachments & Proof Links */}
                    {(item.attachment_url || item.proof_link) && (
                      <div className="daily-item__attachments">
                        {item.attachment_url && (
                          <div
                            className="daily-item__thumb-wrap"
                            onClick={() =>
                              openLightbox(item.attachment_url!, `Log for ${formatDate(item.date)}`)
                            }
                            title="Click to view full screenshot"
                          >
                            <img
                              src={getAttachmentUrl(item.attachment_url)}
                              alt="Log screenshot"
                              className="daily-item__thumb"
                            />
                            <div className="daily-item__thumb-overlay">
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
                            className="daily-item__link-chip"
                            title={item.proof_link}
                          >
                            <LinkIcon size={12} />
                            <span>{formatDeliverableLink(item.proof_link).label}</span>
                            <ExternalLink size={11} />
                          </a>
                        )}
                      </div>
                    )}

                    {/* Manager Feedback */}
                    {itemIsRejected && item.manager_feedback && (
                      <div className="daily-item__feedback daily-item__feedback--rejected">
                        <strong>Manager Rejection Remarks:</strong>
                        <span>“{item.manager_feedback}”</span>
                      </div>
                    )}

                    {itemIsApproved && item.manager_feedback && (
                      <div className="daily-item__feedback daily-item__feedback--approved">
                        <strong>Manager Note:</strong>
                        <span>“{item.manager_feedback}”</span>
                      </div>
                    )}

                    <div className="daily-item__bottom">
                      <span>
                        {item.reviewer_name && item.status !== 'pending'
                          ? `Reviewed by ${item.reviewer_name}`
                          : `Submitted on ${formatDate(item.created_at)}`}
                      </span>

                      {!itemIsApproved && (
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          onClick={() => handleEditPastRecord(item)}
                        >
                          <FileEdit size={13} />
                          {itemIsRejected ? 'Fix & Resubmit' : 'Edit Log'}
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </AsyncState>
        </section>
      </div>

      {/* Lightbox Modal */}
      <ImageModal
        imageUrl={lightboxImage}
        title={lightboxTitle}
        onClose={closeLightbox}
      />
    </div>
  )
}
