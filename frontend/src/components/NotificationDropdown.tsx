import { useState, useEffect, useCallback, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Bell,
  CheckCheck,
  ListTodo,
  CheckCircle2,
  AlertTriangle,
  Send,
  Trash2,
  CheckCircle,
  Clock,
  AlertOctagon,
} from 'lucide-react'
import {
  getNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
} from '@/services/api'
import type { AppNotification, NotificationType } from '@/types'
import './NotificationDropdown.css'

interface NotificationDropdownProps {
  isOpen: boolean
  onClose: () => void
  onUnreadChange?: (unreadCount: number) => void
}

function formatRelativeTime(dateString: string): string {
  const date = new Date(dateString)
  const now = new Date()
  const diffInSecs = Math.floor((now.getTime() - date.getTime()) / 1000)

  if (diffInSecs < 60) return 'Just now'
  const diffInMins = Math.floor(diffInSecs / 60)
  if (diffInMins < 60) return `${diffInMins}m ago`
  const diffInHours = Math.floor(diffInMins / 60)
  if (diffInHours < 24) return `${diffInHours}h ago`
  const diffInDays = Math.floor(diffInHours / 24)
  if (diffInDays === 1) return 'Yesterday'
  if (diffInDays < 7) return `${diffInDays}d ago`

  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function getNotificationIcon(type: NotificationType) {
  switch (type) {
    case 'task_assigned':
      return <ListTodo size={15} />
    case 'task_deadline':
      return <Clock size={15} />
    case 'task_overdue':
      return <AlertOctagon size={15} />
    case 'update_approved':
      return <CheckCircle2 size={15} />
    case 'update_rejected':
      return <AlertTriangle size={15} />
    case 'update_submitted':
      return <Send size={14} />
    case 'task_submitted':
      return <CheckCircle size={15} />
    default:
      return <Bell size={15} />
  }
}


export function NotificationDropdown({
  isOpen,
  onClose,
  onUnreadChange,
}: NotificationDropdownProps) {
  const navigate = useNavigate()
  const [notifications, setNotifications] = useState<AppNotification[]>([])
  const [loading, setLoading] = useState(false)
  const [tab, setTab] = useState<'all' | 'unread'>('all')

  const unreadCount = useMemo(() => {
    return notifications.filter((n) => !n.is_read).length
  }, [notifications])

  const fetchNotificationsList = useCallback(async () => {
    try {
      setLoading(true)
      const data = await getNotifications()
      setNotifications(data)
      const unread = data.filter((n) => !n.is_read).length
      onUnreadChange?.(unread)
    } catch {
      // Ignore network errors in dropdown silently
    } finally {
      setLoading(false)
    }
  }, [onUnreadChange])

  // Fetch when opened or periodically
  useEffect(() => {
    fetchNotificationsList()
    const interval = setInterval(fetchNotificationsList, 25000)
    return () => clearInterval(interval)
  }, [fetchNotificationsList])

  useEffect(() => {
    if (isOpen) {
      fetchNotificationsList()
    }
  }, [isOpen, fetchNotificationsList])

  const handleMarkAllRead = async (e: React.MouseEvent) => {
    e.stopPropagation()
    try {
      await markAllNotificationsAsRead()
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })))
      onUnreadChange?.(0)
    } catch {
      // Fail silently
    }
  }

  const handleItemClick = async (item: AppNotification) => {
    if (!item.is_read) {
      try {
        await markNotificationAsRead(item.id)
        setNotifications((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n))
        )
        onUnreadChange?.(Math.max(0, unreadCount - 1))
      } catch {
        // Continue navigation even if mark read fails
      }
    }
    onClose()
    if (item.link_url) {
      navigate(item.link_url)
    }
  }

  const handleDelete = async (e: React.MouseEvent, id: number) => {
    e.stopPropagation()
    try {
      await deleteNotification(id)
      const next = notifications.filter((n) => n.id !== id)
      setNotifications(next)
      onUnreadChange?.(next.filter((n) => !n.is_read).length)
    } catch {
      // Fail silently
    }
  }

  const filteredItems = useMemo(() => {
    if (tab === 'unread') return notifications.filter((n) => !n.is_read)
    return notifications
  }, [notifications, tab])

  if (!isOpen) return null

  return (
    <div className="notif-dropdown" onClick={(e) => e.stopPropagation()}>
      {/* Header */}
      <div className="notif-dropdown__header">
        <div className="notif-dropdown__title-wrap">
          <span className="notif-dropdown__title">Notifications</span>
          {unreadCount > 0 && (
            <span className="notif-dropdown__badge">{unreadCount} New</span>
          )}
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            className="notif-dropdown__mark-btn"
            onClick={handleMarkAllRead}
            title="Mark all as read"
          >
            <CheckCheck size={14} />
            Mark all read
          </button>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="notif-dropdown__tabs">
        <button
          type="button"
          className={`notif-tab ${tab === 'all' ? 'notif-tab--active' : ''}`}
          onClick={() => setTab('all')}
        >
          All ({notifications.length})
        </button>
        <button
          type="button"
          className={`notif-tab ${tab === 'unread' ? 'notif-tab--active' : ''}`}
          onClick={() => setTab('unread')}
        >
          Unread ({unreadCount})
        </button>
      </div>

      {/* Notifications List */}
      <div className="notif-dropdown__list">
        {loading && notifications.length === 0 ? (
          <div className="notif-empty">
            <p className="notif-empty__desc">Loading notifications…</p>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="notif-empty">
            <Bell size={28} strokeWidth={1.5} className="notif-empty__icon" />
            <p className="notif-empty__title">
              {tab === 'unread' ? 'No unread notifications' : 'No notifications yet'}
            </p>
            <p className="notif-empty__desc">
              {tab === 'unread'
                ? 'You’ve reviewed all your recent activity!'
                : 'Task assignments and update approvals will appear here.'}
            </p>
          </div>
        ) : (
          filteredItems.map((item) => (
            <div
              key={item.id}
              className={`notif-item ${!item.is_read ? 'notif-item--unread' : ''}`}
              onClick={() => handleItemClick(item)}
            >
              <div
                className={`notif-item__icon notif-item__icon--${
                  item.type || 'general'
                }`}
              >
                {getNotificationIcon(item.type)}
              </div>

              <div className="notif-item__content">
                <div className="notif-item__title">
                  <span>{item.title}</span>
                  <span className="notif-item__time">
                    {formatRelativeTime(item.created_at)}
                  </span>
                </div>
                <p className="notif-item__msg">{item.message}</p>
              </div>

              {!item.is_read && <span className="notif-item__dot" />}

              <button
                type="button"
                className="notif-item__delete"
                onClick={(e) => handleDelete(e, item.id)}
                title="Delete notification"
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
