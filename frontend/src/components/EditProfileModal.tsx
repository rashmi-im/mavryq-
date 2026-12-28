import { useState, useRef, useEffect, type FormEvent, type ChangeEvent } from 'react'
import { X, Camera, Loader2, CheckCircle2, User, Phone, Building2, Briefcase, Trash2 } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { updateMyProfile } from '@/services/api'
import { getAttachmentUrl } from '@/utils/constants'
import './EditProfileModal.css'

interface EditProfileModalProps {
  isOpen: boolean
  onClose: () => void
}

function compressImageFile(file: File, maxDim = 300, quality = 0.85): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      const img = new Image()
      img.onload = () => {
        const canvas = document.createElement('canvas')
        let width = img.width
        let height = img.height

        if (width > height) {
          if (width > maxDim) {
            height = Math.round((height * maxDim) / width)
            width = maxDim
          }
        } else {
          if (height > maxDim) {
            width = Math.round((width * maxDim) / height)
            height = maxDim
          }
        }

        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(e.target?.result as string)
          return
        }
        ctx.drawImage(img, 0, 0, width, height)
        const dataUrl = canvas.toDataURL('image/jpeg', quality)
        resolve(dataUrl)
      }
      img.onerror = () => reject(new Error('Failed to load image.'))
      img.src = e.target?.result as string
    }
    reader.onerror = () => reject(new Error('Failed to read image file.'))
    reader.readAsDataURL(file)
  })
}

export function EditProfileModal({ isOpen, onClose }: EditProfileModalProps) {
  const { user, updateUser } = useAuth()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const profile = user?.employee_profile

  const [fullName, setFullName] = useState(user?.full_name ?? '')
  const [phoneNumber, setPhoneNumber] = useState(user?.phone_number ?? '')
  const [department, setDepartment] = useState(profile?.department ?? '')
  const [jobTitle, setJobTitle] = useState(profile?.job_title ?? '')
  const [avatarUrl, setAvatarUrl] = useState(user?.avatar_url ?? '')

  const [isUploading, setIsUploading] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [previewError, setPreviewError] = useState(false)

  useEffect(() => {
    if (isOpen && user) {
      setFullName(user.full_name ?? '')
      setPhoneNumber(user.phone_number ?? '')
      setDepartment(user.employee_profile?.department ?? '')
      setJobTitle(user.employee_profile?.job_title ?? '')
      setAvatarUrl(user.avatar_url ?? '')
      setError(null)
      setSuccess(false)
    }
  }, [isOpen, user])

  useEffect(() => {
    setPreviewError(false)
  }, [avatarUrl])

  if (!isOpen || !user) return null

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith('image/')) {
      setError('Please select an image file (PNG, JPG, WebP).')
      return
    }

    try {
      setIsUploading(true)
      setError(null)
      const dataUrl = await compressImageFile(file, 300, 0.85)
      setAvatarUrl(dataUrl)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to process photo.')
    } finally {
      setIsUploading(false)
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!fullName.trim()) {
      setError('Full name cannot be empty.')
      return
    }

    try {
      setIsSubmitting(true)
      setError(null)
      const updatedUser = await updateMyProfile({
        full_name: fullName.trim(),
        phone_number: phoneNumber.trim() || undefined,
        avatar_url: avatarUrl.trim() ? avatarUrl.trim() : '',
        department: department.trim() || undefined,
        job_title: jobTitle.trim() || undefined,
      })

      updateUser(updatedUser)
      setSuccess(true)
      setTimeout(() => {
        setSuccess(false)
        onClose()
      }, 600)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update profile.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const getInitials = (name: string) => {
    const parts = name.trim().split(/\s+/)
    return parts.slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('') || '?'
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-content edit-profile-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-box">
            <h3>Edit Profile &amp; Avatar</h3>
            <p>Update your personal details, job role, and profile photo.</p>
          </div>
          <button className="modal-close-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="edit-profile-form">
          {error && <div className="modal-alert modal-alert--danger">{error}</div>}
          {success && (
            <div className="modal-alert modal-alert--success">
              <CheckCircle2 size={16} /> Profile updated successfully!
            </div>
          )}

          {/* Avatar Upload Preview */}
          <div className="avatar-upload-section">
            <div className="avatar-preview-box">
              {avatarUrl && !previewError ? (
                <img
                  src={getAttachmentUrl(avatarUrl)}
                  alt={fullName}
                  onError={() => setPreviewError(true)}
                  className="avatar-preview-img"
                />
              ) : (
                <div className="avatar-preview-initials">{getInitials(fullName)}</div>
              )}
              <button
                type="button"
                className="avatar-upload-overlay"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                title="Change Profile Photo"
              >
                {isUploading ? <Loader2 size={20} className="spin" /> : <Camera size={20} />}
              </button>
            </div>
            <input
              type="file"
              ref={fileInputRef}
              style={{ display: 'none' }}
              accept="image/png, image/jpeg, image/webp"
              onChange={handleFileChange}
            />
            <div className="avatar-upload-info">
              <div className="avatar-actions-row">
                <button
                  type="button"
                  className="avatar-select-btn"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                >
                  {isUploading ? 'Uploading...' : 'Upload Photo'}
                </button>
                {avatarUrl && (
                  <button
                    type="button"
                    className="avatar-delete-btn"
                    onClick={() => setAvatarUrl('')}
                    disabled={isUploading}
                    title="Remove profile photo"
                  >
                    <Trash2 size={14} /> Remove Photo
                  </button>
                )}
              </div>
              <span className="avatar-hint">JPG, PNG or WebP. Max 5MB.</span>
            </div>
          </div>

          <div className="edit-profile-grid">
            <div className="form-group">
              <label htmlFor="fullName">
                <User size={14} /> Full Name
              </label>
              <input
                id="fullName"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter your full name"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="phoneNumber">
                <Phone size={14} /> Phone Number
              </label>
              <input
                id="phoneNumber"
                type="text"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="+91 9876543210"
              />
            </div>

            <div className="form-group">
              <label htmlFor="department">
                <Building2 size={14} /> Department
              </label>
              <input
                id="department"
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="e.g. Design &amp; Product"
              />
            </div>

            <div className="form-group">
              <label htmlFor="jobTitle">
                <Briefcase size={14} /> Job Title
              </label>
              <input
                id="jobTitle"
                type="text"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="e.g. Senior Associate"
              />
            </div>
          </div>

          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={isSubmitting || isUploading}>
              {isSubmitting ? (
                <>
                  <Loader2 size={16} className="spin" /> Saving...
                </>
              ) : (
                'Save Changes'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
