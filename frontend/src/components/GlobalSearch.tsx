import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Search,
  X,
  ListChecks,
  Users,
  Calendar,
  Compass,
  ArrowRight,
  ExternalLink,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import {
  getMyTasks,
  getTeamTasks,
  getMyDailyUpdates,
  getEmployeeRoster,
} from '@/services/api'
import { formatDate } from '@/utils/date'
import type { Task, DailyUpdate, EmployeeRosterEntry } from '@/types'
import './GlobalSearch.css'

interface NavigationPage {
  id: string
  title: string
  path: string
  role?: 'manager' | 'employee'
}

interface SearchResults {
  pages: NavigationPage[]
  tasks: Task[]
  members: EmployeeRosterEntry[]
  logs: DailyUpdate[]
  totalCount: number
}

const APP_PAGES: NavigationPage[] = [
  { id: 'dash', title: 'Dashboard', path: '/' },
  { id: 'tasks', title: 'My Tasks & Deliverables', path: '/tasks', role: 'employee' },
  { id: 'daily', title: 'Daily Updates & Work Logs', path: '/daily-updates', role: 'employee' },
  { id: 'profile', title: 'Profile & Account Settings', path: '/profile' },
  { id: 'analytics', title: 'Analytics & Performance', path: '/analytics', role: 'employee' },
  { id: 'mgr-dash', title: 'Manager Dashboard', path: '/manager', role: 'manager' },
  { id: 'mgr-tasks', title: 'Team Tasks Management', path: '/manager/tasks', role: 'manager' },
  { id: 'mgr-daily', title: 'Review Daily Updates', path: '/manager/daily-updates', role: 'manager' },
  { id: 'mgr-employees', title: 'Employees & Team Roster', path: '/manager/employees', role: 'manager' },
  { id: 'mgr-reports', title: 'Manager Reports & Export', path: '/manager/reports', role: 'manager' },
  { id: 'mgr-analytics', title: 'Team Analytics Overview', path: '/manager/analytics', role: 'manager' },
]

export function GlobalSearch() {
  const { user } = useAuth()
  const navigate = useNavigate()

  const [query, setQuery] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  // Cached Search Index Data
  const [tasks, setTasks] = useState<Task[]>([])
  const [dailyUpdates, setDailyUpdates] = useState<DailyUpdate[]>([])
  const [roster, setRoster] = useState<EmployeeRosterEntry[]>([])

  const containerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Pre-fetch search data on first interaction/focus
  const loadSearchData = useCallback(async () => {
    if (tasks.length > 0) return
    try {
      setLoading(true)
      const isManager = user?.role === 'manager'
      const [tasksRes, updatesRes, rosterRes] = await Promise.all([
        isManager ? getTeamTasks() : getMyTasks(),
        getMyDailyUpdates({}),
        isManager ? getEmployeeRoster() : Promise.resolve(undefined),
      ])
      setTasks(tasksRes || [])
      setDailyUpdates(updatesRes || [])
      if (rosterRes) setRoster(rosterRes)
    } catch {
      // Ignore search cache errors
    } finally {
      setLoading(false)
    }
  }, [user, tasks.length])

  // Filter Results
  const results = useMemo<SearchResults | null>(() => {
    const q = query.trim().toLowerCase()
    if (!q) return null

    // 1. Pages
    const matchedPages = APP_PAGES.filter((p) => {
      if (p.role && user?.role && p.role !== user.role) return false
      return p.title.toLowerCase().includes(q)
    }).slice(0, 3)

    // 2. Tasks
    const matchedTasks = tasks.filter((t) => {
      const matchTitle = t.title.toLowerCase().includes(q)
      const matchDesc = (t.description || '').toLowerCase().includes(q)
      const matchStatus = t.status.toLowerCase().includes(q)
      return matchTitle || matchDesc || matchStatus
    }).slice(0, 4)

    // 3. Team Members (if available)
    const matchedMembers = roster.filter((m) => {
      const matchName = m.full_name.toLowerCase().includes(q)
      const matchEmail = m.email.toLowerCase().includes(q)
      const matchDept = (m.department || '').toLowerCase().includes(q)
      return matchName || matchEmail || matchDept
    }).slice(0, 3)

    // 4. Daily Updates
    const matchedLogs = dailyUpdates.filter((d) => {
      const matchDesc = d.description.toLowerCase().includes(q)
      const matchDate = d.date.includes(q)
      return matchDesc || matchDate
    }).slice(0, 3)

    const totalCount =
      matchedPages.length + matchedTasks.length + matchedMembers.length + matchedLogs.length

    return {
      pages: matchedPages,
      tasks: matchedTasks,
      members: matchedMembers,
      logs: matchedLogs,
      totalCount,
    }
  }, [query, tasks, roster, dailyUpdates, user])

  // Close on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Handle item navigation
  function handleSelect(path: string) {
    navigate(path)
    setIsOpen(false)
    setQuery('')
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape') {
      setIsOpen(false)
    }
  }

  return (
    <div className="global-search-wrap" ref={containerRef}>
      <div className="global-search-input-wrap">
        <Search size={16} className="global-search-icon" />
        <input
          ref={inputRef}
          type="search"
          className="global-search-input"
          placeholder="Search tasks, people, updates…"
          value={query}
          onFocus={() => {
            setIsOpen(true)
            loadSearchData()
          }}
          onChange={(e) => {
            setQuery(e.target.value)
            setIsOpen(true)
          }}
          onKeyDown={handleKeyDown}
          aria-label="Search"
        />
        {query && (
          <button
            type="button"
            className="global-search-clear-btn"
            onClick={() => {
              setQuery('')
              inputRef.current?.focus()
            }}
            aria-label="Clear search"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {/* Search Results Dropdown */}
      {isOpen && query.trim() && (
        <div className="global-search-dropdown" role="listbox">
          {loading && (
            <div className="global-search-loading">Searching workspace…</div>
          )}

          {!loading && results && results.totalCount === 0 && (
            <div className="global-search-empty">
              No results found for “<strong>{query}</strong>”.
            </div>
          )}

          {!loading && results && results.totalCount > 0 && (
            <div className="global-search-results">
              {/* Tasks Section */}
              {results.tasks.length > 0 && (
                <div className="global-search-section">
                  <div className="global-search-section__title">
                    <ListChecks size={13} />
                    <span>Tasks ({results.tasks.length})</span>
                  </div>
                  <div className="global-search-list">
                    {results.tasks.map((task) => (
                      <div
                        key={task.id}
                        className="global-search-item"
                        onClick={() =>
                          handleSelect(
                            user?.role === 'manager'
                              ? `/manager/tasks`
                              : `/tasks`
                          )
                        }
                      >
                        <div className="global-search-item__content">
                          <div className="global-search-item__title">{task.title}</div>
                          {task.description && (
                            <div className="global-search-item__sub">{task.description}</div>
                          )}
                        </div>
                        <div className="global-search-item__badge">
                          {task.status.replace('_', ' ')}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Team Members Section */}
              {results.members.length > 0 && (
                <div className="global-search-section">
                  <div className="global-search-section__title">
                    <Users size={13} />
                    <span>Team Members ({results.members.length})</span>
                  </div>
                  <div className="global-search-list">
                    {results.members.map((member) => (
                      <div
                        key={member.id}
                        className="global-search-item"
                        onClick={() => handleSelect(`/manager/employees`)}
                      >
                        <div className="global-search-avatar">
                          {member.full_name.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="global-search-item__content">
                          <div className="global-search-item__title">{member.full_name}</div>
                          <div className="global-search-item__sub">
                            {member.department ? `${member.department} • ` : ''}
                            {member.email}
                          </div>
                        </div>
                        <ArrowRight size={13} className="global-search-item__arrow" />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Daily Work Logs */}
              {results.logs.length > 0 && (
                <div className="global-search-section">
                  <div className="global-search-section__title">
                    <Calendar size={13} />
                    <span>Daily Work Logs ({results.logs.length})</span>
                  </div>
                  <div className="global-search-list">
                    {results.logs.map((log) => (
                      <div
                        key={log.id}
                        className="global-search-item"
                        onClick={() =>
                          handleSelect(
                            user?.role === 'manager'
                              ? `/manager/daily-updates`
                              : `/daily-updates`
                          )
                        }
                      >
                        <div className="global-search-item__content">
                          <div className="global-search-item__title">
                            Log for {formatDate(log.date)}
                          </div>
                          <div className="global-search-item__sub">{log.description}</div>
                        </div>
                        <div className="global-search-item__badge">
                          {log.status}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Navigation Shortcuts */}
              {results.pages.length > 0 && (
                <div className="global-search-section">
                  <div className="global-search-section__title">
                    <Compass size={13} />
                    <span>Pages &amp; Shortcuts</span>
                  </div>
                  <div className="global-search-list">
                    {results.pages.map((p) => (
                      <div
                        key={p.id}
                        className="global-search-item"
                        onClick={() => handleSelect(p.path)}
                      >
                        <div className="global-search-item__content">
                          <div className="global-search-item__title">{p.title}</div>
                        </div>
                        <ExternalLink size={12} className="global-search-item__arrow" />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
