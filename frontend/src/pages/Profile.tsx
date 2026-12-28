import { useState, useCallback, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  User,
  Mail,
  Building2,
  Briefcase,
  Calendar,
  KeyRound,
  CheckCircle2,
  Clock,
  ListChecks,
  TrendingUp,
  FileCheck,
  ShieldCheck,
  ArrowRight,
  Sparkles,
  Pencil,
  Phone,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useAsync } from '@/hooks/useAsync'
import { getMyTaskSummary, getMyDailyUpdatesSummary } from '@/services/api'
import { formatDate } from '@/utils/date'
import { getAttachmentUrl } from '@/utils/constants'
import { ChangePasswordModal } from '@/components/ChangePasswordModal'
import { EditProfileModal } from '@/components/EditProfileModal'
import './Profile.css'

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/)
  return parts.slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('') || '?'
}

function calculateTenure(hireDateStr?: string | null): string {
  if (!hireDateStr) return 'Active Member'
  const [y, m, d] = hireDateStr.split('-').map(Number)
  const hireDate = new Date(y, m - 1, d)
  const now = new Date()

  const diffTime = Math.abs(now.getTime() - hireDate.getTime())
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24))

  if (diffDays < 30) {
    return `${diffDays} ${diffDays === 1 ? 'day' : 'days'} with MAVRYQ`
  }
  const months = Math.floor(diffDays / 30.44)
  if (months < 12) {
    return `${months} ${months === 1 ? 'month' : 'months'} with MAVRYQ`
  }
  const years = (diffDays / 365.25).toFixed(1)
  return `${years} years with MAVRYQ`
}

export function Profile() {
  const { user } = useAuth()
  const [showPasswordModal, setShowPasswordModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [avatarError, setAvatarError] = useState(false)

  const fetchTaskSummary = useCallback(() => getMyTaskSummary(), [])
  const fetchDailySummary = useCallback(() => getMyDailyUpdatesSummary(), [])

  const taskSummary = useAsync(fetchTaskSummary)
  const dailySummary = useAsync(fetchDailySummary)

  const profile = user?.employee_profile

  const completionRate = useMemo(() => {
    const total = taskSummary.data?.total ?? 0
    const completed = taskSummary.data?.completed ?? 0
    return total > 0 ? Math.round((completed / total) * 100) : null
  }, [taskSummary.data])

  if (!user) return null

  const isManager = user.role === 'manager'

  return (
    <div className="profile-page">
      {/* Header */}
      <div className="page-header profile-page__header">
        <div>
          <p className="eyebrow">Employee Identity</p>
          <h2 className="page-header__title">Account &amp; Profile</h2>
          <p className="page-header__subtext">
            Your personal information, work organization details, employment tenure, and security settings.
          </p>
        </div>
        <button
          className="btn-primary profile-edit-btn"
          onClick={() => setShowEditModal(true)}
        >
          <Pencil size={15} /> Edit Profile
        </button>
      </div>

      <div className="profile-layout">
        {/* Main Column */}
        <div className="profile-main">
          {/* Identity Card */}
          <div className="profile-hero-card">
            <div className="profile-hero-card__bg-pattern" />
            <div className="profile-hero-card__content">
              <div className="profile-hero-avatar" style={{ overflow: 'hidden' }}>
                {user.avatar_url && !avatarError ? (
                  <img
                    src={getAttachmentUrl(user.avatar_url)}
                    alt={user.full_name}
                    onError={() => setAvatarError(true)}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  getInitials(user.full_name)
                )}
                <span className="profile-hero-avatar__status-dot" title="Active Account" />
              </div>

              <div className="profile-hero-info">
                <div className="profile-hero-title-row">
                  <h3 className="profile-hero-name">{user.full_name}</h3>
                  <span className={`profile-role-badge profile-role-badge--${user.role}`}>
                    {isManager ? 'Manager' : 'Employee'}
                  </span>
                  <span className="profile-status-badge">
                    <span className="profile-status-dot" />
                    Active
                  </span>
                </div>

                <div className="profile-hero-meta">
                  <span className="profile-hero-meta-item">
                    <Mail size={13} />
                    {user.email}
                  </span>
                  {user.phone_number && (
                    <span className="profile-hero-meta-item">
                      <Phone size={13} />
                      {user.phone_number}
                    </span>
                  )}
                  {profile?.department && (
                    <span className="profile-hero-meta-item">
                      <Building2 size={13} />
                      {profile.department}
                    </span>
                  )}
                  {profile?.job_title && (
                    <span className="profile-hero-meta-item">
                      <Briefcase size={13} />
                      {profile.job_title}
                    </span>
                  )}
                </div>

                <div className="profile-hero-tenure">
                  <Calendar size={13} />
                  <span>
                    {profile?.hire_date
                      ? `Joined ${formatDate(profile.hire_date)} · ${calculateTenure(profile.hire_date)}`
                      : 'Member of MAVRYQ Team'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* KPI Lifetime Stats Cards */}
          <div className="profile-stats-grid">
            <div className="profile-stat-card profile-stat-card--indigo">
              <div className="profile-stat-card__icon">
                <ListChecks size={18} />
              </div>
              <div>
                <div className="profile-stat-card__val">{taskSummary.data?.total ?? 0}</div>
                <div className="profile-stat-card__lbl">Tasks Assigned</div>
              </div>
            </div>

            <div className="profile-stat-card profile-stat-card--emerald">
              <div className="profile-stat-card__icon">
                <CheckCircle2 size={18} />
              </div>
              <div>
                <div className="profile-stat-card__val">{taskSummary.data?.completed ?? 0}</div>
                <div className="profile-stat-card__lbl">Tasks Completed</div>
              </div>
            </div>

            <div className="profile-stat-card profile-stat-card--amber">
              <div className="profile-stat-card__icon">
                <TrendingUp size={18} />
              </div>
              <div>
                <div
                  className={`profile-stat-card__val${completionRate === null ? ' profile-stat-card__val--empty' : ''}`}
                >
                  {completionRate === null ? 'No tasks yet' : `${completionRate}%`}
                </div>
                <div className="profile-stat-card__lbl">Completion Rate</div>
              </div>
            </div>

            <div className="profile-stat-card profile-stat-card--navy">
              <div className="profile-stat-card__icon">
                <FileCheck size={18} />
              </div>
              <div>
                <div className="profile-stat-card__val">{dailySummary.data?.total ?? 0}</div>
                <div className="profile-stat-card__lbl">Daily Logs Submitted</div>
              </div>
            </div>
          </div>

          {/* Personal & Organization Details */}
          <div className="ui-card profile-details-card">
            <div className="profile-details-card__header">
              <h3 className="profile-section-title">
                <User size={16} />
                Employment &amp; Organization Details
              </h3>
              <button
                className="btn-secondary"
                onClick={() => setShowEditModal(true)}
                style={{ fontSize: '12px', padding: '6px 12px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
              >
                <Pencil size={13} /> Edit Details
              </button>
            </div>

            <dl className="profile-details-grid">
              <div className="profile-detail-field">
                <dt>Full Legal Name</dt>
                <dd>{user.full_name}</dd>
              </div>

              <div className="profile-detail-field">
                <dt>Email Address</dt>
                <dd>{user.email}</dd>
              </div>

              <div className="profile-detail-field">
                <dt>Phone / Contact</dt>
                <dd>{user.phone_number ?? 'Not Provided'}</dd>
              </div>

              <div className="profile-detail-field">
                <dt>System User ID</dt>
                <dd className="profile-code-text">#EMP-{String(user.id).padStart(4, '0')}</dd>
              </div>

              <div className="profile-detail-field">
                <dt>Account Role</dt>
                <dd style={{ textTransform: 'capitalize' }}>{user.role}</dd>
              </div>

              <div className="profile-detail-field">
                <dt>Department</dt>
                <dd>{profile?.department ?? 'General Operations'}</dd>
              </div>

              <div className="profile-detail-field">
                <dt>Job Title</dt>
                <dd>{profile?.job_title ?? (isManager ? 'Team Manager' : 'Team Member')}</dd>
              </div>

              <div className="profile-detail-field">
                <dt>Hire / Joining Date</dt>
                <dd>{profile?.hire_date ? formatDate(profile.hire_date) : 'Company Founding'}</dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Sidebar / Actions Column */}
        <div className="profile-sidebar">
          {/* Security & Authentication Card */}
          <div className="ui-card profile-security-card">
            <div className="profile-security-header">
              <div className="profile-security-icon">
                <ShieldCheck size={20} />
              </div>
              <div>
                <h4 className="profile-security-title">Security &amp; Password</h4>
                <p className="profile-security-sub">Manage your login credentials and security.</p>
              </div>
            </div>

            <div className="profile-security-body">
              <div className="profile-security-item">
                <div className="profile-security-item__left">
                  <KeyRound size={15} />
                  <span>Account Password</span>
                </div>
                <span className="profile-security-item__status">••••••••</span>
              </div>

              <button
                type="button"
                className="btn btn--outline profile-change-pwd-btn"
                onClick={() => setShowPasswordModal(true)}
              >
                <KeyRound size={14} />
                <span>Change Password</span>
              </button>
            </div>
          </div>

          {/* Quick Navigation Studio */}
          <div className="ui-card profile-quick-links-card">
            <h4 className="profile-quick-links-title">
              <Sparkles size={15} />
              Quick Shortcuts
            </h4>

            <div className="profile-links-list">
              <Link to="/tasks" className="profile-link-item">
                <div className="profile-link-item__left">
                  <ListChecks size={15} />
                  <span>My Tasks &amp; Deliverables</span>
                </div>
                <ArrowRight size={14} className="profile-link-item__arrow" />
              </Link>

              <Link to="/daily-updates" className="profile-link-item">
                <div className="profile-link-item__left">
                  <Clock size={15} />
                  <span>Log Daily Work Progress</span>
                </div>
                <ArrowRight size={14} className="profile-link-item__arrow" />
              </Link>

              {isManager && (
                <Link to="/manager/employees" className="profile-link-item">
                  <div className="profile-link-item__left">
                    <Building2 size={15} />
                    <span>Manage Team Roster</span>
                  </div>
                  <ArrowRight size={14} className="profile-link-item__arrow" />
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Change Password Modal */}
      <ChangePasswordModal
        isOpen={showPasswordModal}
        onClose={() => setShowPasswordModal(false)}
      />

      {/* Edit Profile & Avatar Modal */}
      <EditProfileModal
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
      />
    </div>
  )
}
