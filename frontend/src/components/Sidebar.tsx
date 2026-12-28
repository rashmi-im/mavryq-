import { NavLink } from 'react-router-dom'
import { X, LogOut } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { APP_SHORT_NAME } from '@/utils/constants'
import type { NavItem } from '@/types'
import './Sidebar.css'

interface SidebarProps {
  open: boolean
  onClose: () => void
  items: NavItem[]
  roleLabel: string
}

export function Sidebar({ open, onClose, items, roleLabel }: SidebarProps) {
  const { logout } = useAuth()

  return (
    <>
      {open && <div className="sidebar-scrim" onClick={onClose} aria-hidden="true" />}

      <aside className={`sidebar ${open ? 'sidebar--open' : ''}`}>
        <div className="sidebar__plate">
          <div className="sidebar__mark" aria-hidden="true">
            <img src="/mavryq-logo.png" alt="MAVRYQ Logo" className="sidebar__logo-img" />
          </div>
          <div className="sidebar__wordmark">
            <span className="sidebar__wordmark-title">{APP_SHORT_NAME}</span>
            <span className="sidebar__wordmark-sub">Workspace</span>
          </div>

          {/* Cut mark button to close sidebar */}
          <button
            type="button"
            className="sidebar__close"
            onClick={onClose}
            aria-label="Close sidebar"
            title="Close sidebar"
          >
            <X size={16} strokeWidth={2.2} />
          </button>
        </div>

        <nav className="sidebar__nav" aria-label="Primary">
          <ul>
            {items.map((item) => {
              const Icon = item.icon
              return (
                <li key={item.id}>
                  <NavLink
                    to={item.path}
                    end={item.path === '/' || item.path === '/manager'}
                    onClick={() => {
                      // On mobile screens, auto-close sidebar on click
                      if (typeof window !== 'undefined' && window.innerWidth < 1025) {
                        onClose()
                      }
                    }}
                    className={({ isActive }) =>
                      `sidebar__link ${isActive ? 'sidebar__link--active' : ''}`
                    }
                  >
                    <span className="sidebar__link-rail" aria-hidden="true" />
                    <Icon size={18} strokeWidth={1.75} />
                    <span className="sidebar__link-label">{item.label}</span>
                  </NavLink>
                </li>
              )
            })}
          </ul>
        </nav>

        <div className="sidebar__footer">
          <p className="sidebar__footer-eyebrow">Signed in as</p>
          <p className="sidebar__footer-value">{roleLabel}</p>
          <button type="button" className="sidebar__signout" onClick={logout}>
            <LogOut size={15} strokeWidth={1.75} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>
    </>
  )
}
