import { useState, useEffect, useRef, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { Menu, Bell, LogOut, Sun, Moon, KeyRound, User } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useTheme } from '@/context/ThemeContext'
import { getUnreadNotificationCount } from '@/services/api'
import { getAttachmentUrl } from '@/utils/constants'
import { NotificationDropdown } from '@/components/NotificationDropdown'
import { ChangePasswordModal } from '@/components/ChangePasswordModal'
import { GlobalSearch } from '@/components/GlobalSearch'
import './Header.css'

interface HeaderProps {
  onMenuClick: () => void
  pageTitle: string
}

function toTitleCase(name: string): string {
  if (!name) return ''
  return name
    .trim()
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ')
}

export function Header({ onMenuClick, pageTitle }: HeaderProps) {
  const { user, logout } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const [notifOpen, setNotifOpen] = useState(false)
  const [pwdModalOpen, setPwdModalOpen] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  const notifRef = useRef<HTMLDivElement>(null)



  const fetchUnread = useCallback(async () => {
    try {
      const res = await getUnreadNotificationCount()
      setUnreadCount(res.unread_count)
    } catch {
      // Ignore
    }
  }, [])

  useEffect(() => {
    fetchUnread()
    const interval = setInterval(fetchUnread, 20000)
    return () => clearInterval(interval)
  }, [fetchUnread])

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setNotifOpen(false)
      }
    }
    if (notifOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [notifOpen])

  const [imgError, setImgError] = useState(false)

  useEffect(() => {
    setImgError(false)
  }, [user?.avatar_url])

  return (
    <header className="header">
      <div className="header__left">
        <button
          type="button"
          className="header__menu-btn"
          onClick={onMenuClick}
          aria-label="Open navigation"
        >
          <Menu size={20} strokeWidth={1.75} />
        </button>
        <h1 className="header__title">{pageTitle}</h1>
      </div>

      <GlobalSearch />

      <div className="header__right">
        {/* Dark / Light Mode Switcher */}
        <button
          type="button"
          className="header__icon-btn header__theme-btn"
          aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          onClick={toggleTheme}
        >
          {theme === 'dark' ? (
            <Sun size={18} strokeWidth={1.8} className="header__theme-icon--sun" />
          ) : (
            <Moon size={18} strokeWidth={1.8} className="header__theme-icon--moon" />
          )}
        </button>

        {/* Notification Bell with Dropdown */}
        <div className="header__notif-wrap" ref={notifRef}>
          <button
            type="button"
            className="header__icon-btn"
            aria-label="Notifications"
            onClick={() => setNotifOpen((prev) => !prev)}
            title="Notifications"
          >
            <Bell size={18} strokeWidth={1.75} />
            {unreadCount > 0 && (
              <span className="header__notif-badge">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>

          <NotificationDropdown
            isOpen={notifOpen}
            onClose={() => setNotifOpen(false)}
            onUnreadChange={setUnreadCount}
          />
        </div>


        {user && (
          <Link
            to={user.role === 'manager' ? '/manager/profile' : '/profile'}
            className="header__profile header__profile--link"
            title="View & Edit Profile"
          >
            <div className="header__avatar" aria-hidden="true" title={user.full_name} style={{ overflow: 'hidden' }}>
              {user.avatar_url && !imgError ? (
                <img
                  src={getAttachmentUrl(user.avatar_url)}
                  alt={user.full_name}
                  onError={() => setImgError(true)}
                  style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }}
                />
              ) : (
                <User size={16} strokeWidth={2.2} />
              )}
            </div>
            <div className="header__profile-text">
              <span className="header__profile-name">{toTitleCase(user.full_name)}</span>
              <span className="header__profile-role">
                {user.role === 'manager' ? 'Manager' : 'Employee'}
              </span>
            </div>
          </Link>
        )}

        {/* Change Password Button */}
        <button
          type="button"
          className="header__icon-btn"
          aria-label="Change Password"
          title="Change Password"
          onClick={() => setPwdModalOpen(true)}
        >
          <KeyRound size={18} strokeWidth={1.75} />
        </button>

        <button
          type="button"
          className="header__icon-btn"
          aria-label="Sign out"
          title="Sign out"
          onClick={logout}
        >
          <LogOut size={18} strokeWidth={1.75} />
        </button>
      </div>

      <ChangePasswordModal
        isOpen={pwdModalOpen}
        onClose={() => setPwdModalOpen(false)}
      />
    </header>
  )
}


