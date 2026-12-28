import { useState, type FormEvent } from 'react'
import { KeyRound, Eye, EyeOff, CheckCircle2, AlertCircle, X } from 'lucide-react'
import { changePassword, ApiError } from '@/services/api'
import './ChangePasswordModal.css'

interface ChangePasswordModalProps {
  isOpen: boolean
  onClose: () => void
}

export function ChangePasswordModal({ isOpen, onClose }: ChangePasswordModalProps) {
  const [oldPassword, setOldPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [showOld, setShowOld] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)


  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (!isOpen) return null

  function handleResetAndClose() {
    setOldPassword('')
    setNewPassword('')
    setConfirmPassword('')
    setError(null)
    setSuccess(null)
    onClose()
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccess(null)

    if (!oldPassword) {
      setError('Please enter your current password.')
      return
    }

    if (!newPassword || newPassword.length < 6) {
      setError('New password must be at least 6 characters long.')
      return
    }

    if (newPassword === oldPassword) {
      setError('New password must be different from current password.')
      return
    }

    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.')
      return
    }

    try {
      setSubmitting(true)
      const res = await changePassword({
        old_password: oldPassword,
        new_password: newPassword,
      })
      setSuccess(res.message)
      window.setTimeout(() => {
        handleResetAndClose()
      }, 2000)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not change password. Please check your current password.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="pwd-modal-overlay" onClick={handleResetAndClose} role="dialog" aria-modal="true">
      <div className="pwd-modal" onClick={(e) => e.stopPropagation()}>
        <div className="pwd-modal__header">
          <div className="pwd-modal__title-group">
            <div className="pwd-modal__icon-badge">
              <KeyRound size={18} />
            </div>
            <h2 className="pwd-modal__title">Change Password</h2>
          </div>
          <button
            type="button"
            className="pwd-modal__close-btn"
            onClick={handleResetAndClose}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        {error && (
          <div className="pwd-modal__error" role="alert">
            <AlertCircle size={15} />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="pwd-modal__success">
            <CheckCircle2 size={15} />
            <span>{success}</span>
          </div>
        )}

        <form className="pwd-modal__body" onSubmit={handleSubmit} noValidate>
          {/* Current Password */}
          <div className="pwd-modal__field">
            <label htmlFor="modal-old-pwd">Current Password</label>
            <div className="pwd-modal__input-wrap">
              <input
                id="modal-old-pwd"
                type={showOld ? 'text' : 'password'}
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                placeholder="Enter current password"
                className="form-input"
                disabled={submitting}
              />
              <button
                type="button"
                className="pwd-modal__eye-btn"
                onClick={() => setShowOld((p) => !p)}
                aria-label={showOld ? 'Hide' : 'Show'}
              >
                {showOld ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          {/* New Password */}
          <div className="pwd-modal__field">
            <label htmlFor="modal-new-pwd">New Password</label>
            <div className="pwd-modal__input-wrap">
              <input
                id="modal-new-pwd"
                type={showNew ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="form-input"
                disabled={submitting}
              />
              <button
                type="button"
                className="pwd-modal__eye-btn"
                onClick={() => setShowNew((p) => !p)}
                aria-label={showNew ? 'Hide' : 'Show'}
              >
                {showNew ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          {/* Confirm New Password */}
          <div className="pwd-modal__field">
            <label htmlFor="modal-confirm-pwd">Confirm New Password</label>
            <div className="pwd-modal__input-wrap">
              <input
                id="modal-confirm-pwd"
                type={showConfirmPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat new password"
                className="form-input"
                disabled={submitting}
              />
              <button
                type="button"
                className="pwd-modal__eye-btn"
                onClick={() => setShowConfirmPassword((p) => !p)}
                aria-label={showConfirmPassword ? 'Hide' : 'Show'}
              >
                {showConfirmPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>

            </div>
          </div>

          <div className="pwd-modal__actions">
            <button
              type="button"
              className="btn btn--secondary"
              onClick={handleResetAndClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn--primary"
              disabled={submitting}
            >
              {submitting ? 'Updating…' : 'Update Password'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
