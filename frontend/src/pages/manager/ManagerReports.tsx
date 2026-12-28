import { useCallback, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  TrendingUp,
  CheckCircle2,
  AlertTriangle,
  Users,
  ListChecks,
  Plus,
  Building2,
  PieChart,
  ChevronRight,
  ExternalLink,
  Search,
  X,
  FileSpreadsheet,
  Printer,
  FileText,
  ChevronDown,
} from 'lucide-react'
import { useAsync } from '@/hooks/useAsync'
import { AsyncState } from '@/components/AsyncState'
import { StatusBadge } from '@/components/StatusBadge'
import { PriorityBadge } from '@/components/PriorityBadge'
import { DueDateBadge } from '@/components/DueDateBadge'
import { getManagerReports, getEmployeeRoster, getTeamTasks, getManagerDailyUpdates } from '@/services/api'
import {
  exportPerformanceReportCSV,
  exportCompletedTasksCSV,
  exportDailyWorkLogsCSV,
  exportExecutiveReportPDF,
} from '@/utils/exportReports'
import type { Task } from '@/types'
import './ManagerReports.css'

type FilterCategory = 'completed' | 'in_progress' | 'pending' | 'overdue' | 'department' | 'employee' | null

export function ManagerReports() {
  const fetchReports = useCallback(() => getManagerReports(), [])
  const fetchRoster = useCallback(() => getEmployeeRoster(), [])
  const fetchTasks = useCallback(() => getTeamTasks({}), [])

  const reports = useAsync(fetchReports)
  const roster = useAsync(fetchRoster)
  const allTasks = useAsync(fetchTasks)

  // Drilldown Modal State
  const [activeFilter, setActiveFilter] = useState<FilterCategory>(null)
  const [filterContext, setFilterContext] = useState<string | null>(null) // e.g. department name or employee name
  const [drillSearch, setDrillSearch] = useState('')

  // Export State
  const [showExportMenu, setShowExportMenu] = useState(false)
  const [isExporting, setIsExporting] = useState(false)

  const summary = reports.data
  const employees = roster.data ?? []
  const tasksList = allTasks.data ?? []

  const totalTasks = summary?.total_tasks ?? tasksList.length
  const completedTasks = summary?.completed_tasks ?? tasksList.filter((t) => t.status === 'completed').length
  const inProgressTasks = summary?.in_progress_tasks ?? tasksList.filter((t) => t.status === 'in_progress').length
  const pendingTasks = summary?.pending_tasks ?? tasksList.filter((t) => t.status === 'pending').length
  const overdueTasks = summary?.overdue_tasks ?? tasksList.filter((t) => t.is_overdue).length
  const completionRate = summary?.team_completion_rate ?? (totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0)

  // Radial progress calculations
  const radius = 30
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset = circumference - (completionRate / 100) * circumference

  // Department Breakdown
  const deptStats = useMemo(() => {
    const map = new Map<string, { total: number; completed: number; employees: number }>()

    employees.forEach((emp) => {
      const dept = emp.department?.trim() || 'General'
      const curr = map.get(dept) || { total: 0, completed: 0, employees: 0 }
      curr.employees += 1
      curr.total += emp.total_tasks
      curr.completed += emp.completed_tasks
      map.set(dept, curr)
    })

    return Array.from(map.entries()).map(([dept, stats]) => ({
      dept,
      employees: stats.employees,
      total: stats.total,
      completed: stats.completed,
      rate: stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0,
    }))
  }, [employees])

  // Priority Distribution
  const priorityStats = useMemo(() => {
    const high = tasksList.filter((t) => t.priority === 'high' || t.priority === 'urgent').length
    const med = tasksList.filter((t) => t.priority === 'medium').length
    const low = tasksList.filter((t) => t.priority === 'low').length
    return { high, med, low }
  }, [tasksList])

  // Drilldown Filtered Task List
  const filteredTasks = useMemo(() => {
    if (!activeFilter) return []

    let list: Task[] = []
    if (activeFilter === 'completed') {
      list = tasksList.filter((t) => t.status === 'completed')
    } else if (activeFilter === 'in_progress') {
      list = tasksList.filter((t) => t.status === 'in_progress')
    } else if (activeFilter === 'pending') {
      list = tasksList.filter((t) => t.status === 'pending')
    } else if (activeFilter === 'overdue') {
      list = tasksList.filter((t) => t.is_overdue)
    } else if (activeFilter === 'department' && filterContext) {
      const empIds = employees
        .filter((e) => (e.department?.trim() || 'General') === filterContext)
        .map((e) => e.id)
      list = tasksList.filter((t) => empIds.includes(t.assignee.id))
    } else if (activeFilter === 'employee' && filterContext) {
      list = tasksList.filter((t) => t.assignee.full_name === filterContext)
    }

    if (drillSearch.trim()) {
      const q = drillSearch.toLowerCase()
      list = list.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.assignee.full_name.toLowerCase().includes(q) ||
          (t.description && t.description.toLowerCase().includes(q)),
      )
    }

    return list
  }, [activeFilter, filterContext, tasksList, employees, drillSearch])

  // Open modal helper
  function openDrillDown(category: FilterCategory, context: string | null = null) {
    setActiveFilter(category)
    setFilterContext(context)
    setDrillSearch('')
  }

  function closeDrillDown() {
    setActiveFilter(null)
    setFilterContext(null)
    setDrillSearch('')
  }

  // Get modal title
  function getModalTitle() {
    if (activeFilter === 'completed') return { title: `Completed Deliverables (${filteredTasks.length})`, icon: '🟢', sub: 'Team members who have finished their tasks' }
    if (activeFilter === 'in_progress') return { title: `In Progress Tasks (${filteredTasks.length})`, icon: '🔵', sub: 'Deliverables currently actively being worked on' }
    if (activeFilter === 'pending') return { title: `Pending Queue (${filteredTasks.length})`, icon: '🟡', sub: 'Queued deliverables awaiting kickoff' }
    if (activeFilter === 'overdue') return { title: `Overdue Tasks (${filteredTasks.length})`, icon: '🔴', sub: 'Deliverables that have passed their target due date' }
    if (activeFilter === 'department') return { title: `${filterContext} Department Tasks (${filteredTasks.length})`, icon: '🏢', sub: `All active deliverables in ${filterContext}` }
    if (activeFilter === 'employee') return { title: `${filterContext}'s Tasks (${filteredTasks.length})`, icon: '👤', sub: `Assigned deliverables for ${filterContext}` }
    return { title: 'Task Details', icon: '📋', sub: '' }
  }

  // Export Actions
  async function handleExportPerformanceCSV() {
    setShowExportMenu(false)
    exportPerformanceReportCSV({ summary, employees, tasks: tasksList })
  }

  async function handleExportCompletedCSV() {
    setShowExportMenu(false)
    exportCompletedTasksCSV(tasksList)
  }

  async function handleExportDailyLogsCSV() {
    setShowExportMenu(false)
    try {
      setIsExporting(true)
      const logs = await getManagerDailyUpdates({})
      exportDailyWorkLogsCSV(logs)
    } catch (err) {
      console.error('Failed to fetch daily logs for export:', err)
      alert('Could not export daily work logs. Please try again.')
    } finally {
      setIsExporting(false)
    }
  }

  function handleExportPDF() {
    setShowExportMenu(false)
    exportExecutiveReportPDF()
  }

  const modalMeta = getModalTitle()

  return (
    <div className="mgr-reports-hub">
      {/* Executive Hero Banner */}
      <div className="mgr-reports-hero">
        <div>
          <div className="mgr-reports-hero__pill">
            <PieChart size={13} />
            <span>Executive Performance Intelligence</span>
          </div>
          <h1 className="mgr-reports-hero__title">Reports &amp; Analytics</h1>
          <p className="mgr-reports-hero__sub">
            Visual breakdown of team performance, active work progress, workload distribution, and task completion.
          </p>
        </div>

        <div className="mgr-reports-hero__actions">
          {/* Export CSV Dropdown */}
          <div className="reports-export-dropdown-wrap">
            <button
              type="button"
              className="btn-reports-action btn-reports-action--export"
              onClick={() => setShowExportMenu((prev) => !prev)}
              disabled={isExporting}
              title="Download CSV Reports"
            >
              <FileSpreadsheet size={15} />
              <span>{isExporting ? 'Exporting...' : 'Export CSV'}</span>
              <ChevronDown
                size={13}
                style={{
                  transform: showExportMenu ? 'rotate(180deg)' : 'none',
                  transition: 'transform 0.2s',
                }}
              />
            </button>

            {showExportMenu && (
              <div className="reports-export-menu">
                <button
                  type="button"
                  className="reports-export-menu__item"
                  onClick={handleExportPerformanceCSV}
                >
                  <TrendingUp size={15} className="reports-export-menu__icon--blue" />
                  <div>
                    <div className="reports-export-menu__title">Performance &amp; Output Speed Report</div>
                    <div className="reports-export-menu__sub">Full team KPIs, department rates &amp; tasks (.csv)</div>
                  </div>
                </button>

                <button
                  type="button"
                  className="reports-export-menu__item"
                  onClick={handleExportCompletedCSV}
                >
                  <CheckCircle2 size={15} className="reports-export-menu__icon--green" />
                  <div>
                    <div className="reports-export-menu__title">Completed Deliverables</div>
                    <div className="reports-export-menu__sub">Finished tasks and submission deliverables (.csv)</div>
                  </div>
                </button>

                <button
                  type="button"
                  className="reports-export-menu__item"
                  onClick={handleExportDailyLogsCSV}
                >
                  <FileText size={15} className="reports-export-menu__icon--amber" />
                  <div>
                    <div className="reports-export-menu__title">Daily Work Logs</div>
                    <div className="reports-export-menu__sub">Employee daily submissions &amp; approvals (.csv)</div>
                  </div>
                </button>
              </div>
            )}
          </div>

          {/* Export PDF / Print Button */}
          <button
            type="button"
            className="btn-reports-action btn-reports-action--pdf"
            onClick={handleExportPDF}
            title="Generate print-ready executive PDF report"
          >
            <Printer size={15} />
            <span>Export PDF</span>
          </button>

          <Link to="/manager/tasks" className="btn-reports-action btn-reports-action--primary">
            <Plus size={15} />
            <span>Dispatch Task</span>
          </Link>
          <Link to="/manager/employees" className="btn-reports-action btn-reports-action--primary">
            <Users size={15} />
            <span>Team Roster</span>
          </Link>
        </div>
      </div>

      <AsyncState status={reports.status} error={reports.error} isEmpty={false}>
        {/* 4 Rich Visual KPI Metric Cards */}
        <div className="mgr-reports-kpis">
          {/* KPI 1: Team Delivery Rate (Clickable) */}
          <div
            className="reports-kpi-card reports-kpi-card--clickable"
            onClick={() => openDrillDown('completed')}
            title="Click to view all completed deliverables and who completed them"
          >
            <div className="reports-kpi-card__top">
              <span className="reports-kpi-card__label">Team Delivery Rate</span>
              <div className="reports-kpi-card__icon reports-kpi-card__icon--green">
                <TrendingUp size={18} />
              </div>
            </div>

            <div className="reports-kpi-card__body-radial">
              <div className="reports-radial-wrap">
                <svg className="reports-radial-svg" width="72" height="72" viewBox="0 0 80 80">
                  <circle className="reports-radial-bg" cx="40" cy="40" r={radius} strokeWidth="7" />
                  <circle
                    className="reports-radial-fill"
                    cx="40"
                    cy="40"
                    r={radius}
                    strokeWidth="7"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                  />
                </svg>
                <span className="reports-radial-num">
                  {totalTasks > 0 ? `${completionRate}%` : '—'}
                </span>
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '1.15rem', color: 'var(--color-text-primary)' }}>
                  {totalTasks > 0 ? `${completedTasks} of ${totalTasks}` : 'No tasks yet'}
                </div>
                <div className="reports-kpi-card__sub-lbl">Completed · Click to view →</div>
              </div>
            </div>
          </div>

          {/* KPI 2: Ongoing Work (Clickable) */}
          <div
            className="reports-kpi-card reports-kpi-card--clickable"
            onClick={() => openDrillDown('in_progress')}
            title="Click to view all in-progress deliverables and active assignees"
          >
            <div className="reports-kpi-card__top">
              <span className="reports-kpi-card__label">Ongoing Work</span>
              <div className="reports-kpi-card__icon reports-kpi-card__icon--blue">
                <ListChecks size={18} />
              </div>
            </div>
            <div>
              <div className="reports-kpi-card__large-val">{inProgressTasks + pendingTasks}</div>
              <div className="reports-kpi-card__sub-lbl">
                {inProgressTasks} in progress · {pendingTasks} queued
              </div>
              <div className="reports-kpi-card__tag reports-kpi-card__tag--neutral">
                View Active Work →
              </div>
            </div>
          </div>

          {/* KPI 3: Workforce Capacity */}
          <div className="reports-kpi-card">
            <div className="reports-kpi-card__top">
              <span className="reports-kpi-card__label">Active Workforce</span>
              <div className="reports-kpi-card__icon reports-kpi-card__icon--amber">
                <Users size={18} />
              </div>
            </div>
            <div>
              <div className="reports-kpi-card__large-val">{employees.filter((e) => e.is_active).length}</div>
              <div className="reports-kpi-card__sub-lbl">Active team members</div>
              <div className="reports-kpi-card__tag reports-kpi-card__tag--success">
                Full Coverage ✓
              </div>
            </div>
          </div>

          {/* KPI 4: Critical & Overdue (Clickable) */}
          <div
            className="reports-kpi-card reports-kpi-card--clickable"
            onClick={() => openDrillDown('overdue')}
            title="Click to inspect all overdue tasks and assigned employees"
          >
            <div className="reports-kpi-card__top">
              <span className="reports-kpi-card__label">Critical &amp; Overdue</span>
              <div className="reports-kpi-card__icon reports-kpi-card__icon--red">
                <AlertTriangle size={18} />
              </div>
            </div>
            <div>
              <div className="reports-kpi-card__large-val" style={{ color: overdueTasks > 0 ? '#ef4444' : 'var(--color-text-primary)' }}>
                {overdueTasks}
              </div>
              <div className="reports-kpi-card__sub-lbl">
                {overdueTasks > 0 ? 'Requires immediate attention' : 'All milestones on track'}
              </div>
              <div className={`reports-kpi-card__tag ${overdueTasks > 0 ? 'reports-kpi-card__tag--danger' : 'reports-kpi-card__tag--success'}`}>
                {overdueTasks > 0 ? 'Inspect Overdue Items →' : 'Zero Overdue Items ✓'}
              </div>
            </div>
          </div>
        </div>

        {/* Visual Segmented Progress Bar with Clickable Cards */}
        <div className="mgr-reports-panel">
          <div className="mgr-reports-panel__header">
            <div>
              <h3 className="mgr-reports-panel__title">Task Progress &amp; Completion Breakdown</h3>
              <p className="mgr-reports-panel__sub">Click on any status pill or segment below to see exact employee assignments</p>
            </div>
          </div>

          {/* Horizontal Multi-Segmented Progress Bar */}
          <div className="reports-pipeline-bar">
            {totalTasks > 0 ? (
              <>
                <div
                  className="reports-pipe-seg reports-pipe-seg--completed"
                  style={{ width: `${(completedTasks / totalTasks) * 100}%` }}
                  onClick={() => openDrillDown('completed')}
                  title={`Click to view ${completedTasks} Completed Deliverables`}
                />
                <div
                  className="reports-pipe-seg reports-pipe-seg--in_progress"
                  style={{ width: `${(inProgressTasks / totalTasks) * 100}%` }}
                  onClick={() => openDrillDown('in_progress')}
                  title={`Click to view ${inProgressTasks} In-Progress Tasks`}
                />
                <div
                  className="reports-pipe-seg reports-pipe-seg--pending"
                  style={{ width: `${(pendingTasks / totalTasks) * 100}%` }}
                  onClick={() => openDrillDown('pending')}
                  title={`Click to view ${pendingTasks} Pending Tasks`}
                />
                <div
                  className="reports-pipe-seg reports-pipe-seg--overdue"
                  style={{ width: `${(overdueTasks / totalTasks) * 100}%` }}
                  onClick={() => openDrillDown('overdue')}
                  title={`Click to view ${overdueTasks} Overdue Tasks`}
                />
              </>
            ) : (
              <div style={{ width: '100%', background: 'var(--color-border)' }} />
            )}
          </div>

          {/* 4 Interactive Pipeline Metric Cards */}
          <div className="reports-pipeline-stats">
            {/* Completed */}
            <div
              className="reports-pipe-stat-card"
              onClick={() => openDrillDown('completed')}
              title="Click to view all employees with completed tasks"
            >
              <div className="reports-pipe-stat-card__left">
                <span className="reports-pipe-dot reports-pipe-dot--completed" />
                <div>
                  <div className="reports-pipe-stat-card__lbl">Completed</div>
                  <div className="reports-pipe-stat-card__val">{completedTasks}</div>
                </div>
              </div>
              <ChevronRight size={16} className="reports-pipe-stat-card__arrow" />
            </div>

            {/* In Progress */}
            <div
              className="reports-pipe-stat-card"
              onClick={() => openDrillDown('in_progress')}
              title="Click to view all employees working on active tasks"
            >
              <div className="reports-pipe-stat-card__left">
                <span className="reports-pipe-dot reports-pipe-dot--in_progress" />
                <div>
                  <div className="reports-pipe-stat-card__lbl">In Progress</div>
                  <div className="reports-pipe-stat-card__val">{inProgressTasks}</div>
                </div>
              </div>
              <ChevronRight size={16} className="reports-pipe-stat-card__arrow" />
            </div>

            {/* Pending Queue */}
            <div
              className="reports-pipe-stat-card"
              onClick={() => openDrillDown('pending')}
              title="Click to view all queued deliverables"
            >
              <div className="reports-pipe-stat-card__left">
                <span className="reports-pipe-dot reports-pipe-dot--pending" />
                <div>
                  <div className="reports-pipe-stat-card__lbl">Pending Queue</div>
                  <div className="reports-pipe-stat-card__val">{pendingTasks}</div>
                </div>
              </div>
              <ChevronRight size={16} className="reports-pipe-stat-card__arrow" />
            </div>

            {/* Overdue */}
            <div
              className="reports-pipe-stat-card"
              onClick={() => openDrillDown('overdue')}
              title="Click to view all overdue deliverables and owners"
            >
              <div className="reports-pipe-stat-card__left">
                <span className="reports-pipe-dot reports-pipe-dot--overdue" />
                <div>
                  <div className="reports-pipe-stat-card__lbl">Overdue</div>
                  <div className="reports-pipe-stat-card__val" style={{ color: overdueTasks > 0 ? '#ef4444' : undefined }}>
                    {overdueTasks}
                  </div>
                </div>
              </div>
              <ChevronRight size={16} className="reports-pipe-stat-card__arrow" />
            </div>
          </div>
        </div>

        {/* 2-Column Section: Department Progress & Top Team Leaderboard */}
        <div className="mgr-reports-grid-2">
          {/* Department Progress Breakdown (Clickable) */}
          <div className="mgr-reports-panel">
            <div className="mgr-reports-panel__header">
              <div>
                <h3 className="mgr-reports-panel__title">Department Speed &amp; Output</h3>
                <p className="mgr-reports-panel__sub">Click any department to inspect all deliverables</p>
              </div>
            </div>

            <div className="reports-dept-list">
              {deptStats.length > 0 ? (
                deptStats.map((item) => (
                  <div
                    className="reports-dept-item"
                    key={item.dept}
                    onClick={() => openDrillDown('department', item.dept)}
                    title={`Click to view tasks in ${item.dept}`}
                  >
                    <div className="reports-dept-item__top">
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <Building2 size={14} className="text-muted" />
                        {item.dept} ({item.employees} members)
                      </span>
                      <span>
                        {item.total > 0 ? `${item.completed}/${item.total} (${item.rate}%)` : 'No tasks yet'} →
                      </span>
                    </div>
                    <div className="reports-dept-item__bar">
                      <div
                        className="reports-dept-item__fill"
                        style={{ width: `${item.rate}%` }}
                      />
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-muted" style={{ fontSize: '0.85rem' }}>No department data available.</p>
              )}
            </div>
          </div>

          {/* Team Delivery Leaderboard (Clickable) */}
          <div className="mgr-reports-panel">
            <div className="mgr-reports-panel__header">
              <div>
                <h3 className="mgr-reports-panel__title">Team Completion Speed</h3>
                <p className="mgr-reports-panel__sub">Click any member to inspect their deliverables</p>
              </div>
              <Link to="/manager/employees" style={{ fontSize: '0.78rem', color: 'var(--color-primary)', fontWeight: 700 }}>
                View All →
              </Link>
            </div>

            <div className="reports-roster-list">
              {employees.slice(0, 4).map((emp) => {
                const initials = emp.full_name
                  .split(' ')
                  .map((n) => n[0])
                  .join('')
                  .toUpperCase()
                  .slice(0, 2)

                const pillClass =
                  emp.completion_rate >= 70
                    ? 'reports-rate-pill--high'
                    : emp.completion_rate >= 30
                    ? 'reports-rate-pill--med'
                    : 'reports-rate-pill--low'

                return (
                  <div
                    className="reports-roster-item"
                    key={emp.id}
                    onClick={() => openDrillDown('employee', emp.full_name)}
                    title={`Click to view deliverables assigned to ${emp.full_name}`}
                  >
                    <div className="reports-roster-item__left">
                      <div className="reports-roster-avatar">{initials}</div>
                      <div>
                        <div className="reports-roster-name">{emp.full_name}</div>
                        <div className="reports-roster-sub">
                          {emp.department ?? 'General'} • {emp.completed_tasks} / {emp.total_tasks} done
                        </div>
                      </div>
                    </div>

                    <div className="reports-roster-item__right">
                      {emp.total_tasks > 0 ? (
                        <span className={`reports-rate-pill ${pillClass}`}>
                          {emp.completion_rate}%
                        </span>
                      ) : (
                        <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', fontWeight: 500 }}>
                          No tasks yet
                        </span>
                      )}
                      <ChevronRight size={14} style={{ color: 'var(--color-text-muted)', opacity: 0.7 }} />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        {/* Priority Allocation Panel */}
        <div className="mgr-reports-panel">
          <div className="mgr-reports-panel__header">
            <div>
              <h3 className="mgr-reports-panel__title">Urgency &amp; Priority Allocation</h3>
              <p className="mgr-reports-panel__sub">Distribution of active workload by urgency level</p>
            </div>
          </div>

          <div className="reports-pipeline-stats">
            <div className="reports-pipe-stat-card" onClick={() => openDrillDown('overdue')}>
              <span className="reports-pipe-dot" style={{ background: '#ef4444' }} />
              <div>
                <div className="reports-pipe-stat-card__lbl">High / Urgent Priority</div>
                <div className="reports-pipe-stat-card__val">{priorityStats.high}</div>
              </div>
            </div>

            <div className="reports-pipe-stat-card" onClick={() => openDrillDown('in_progress')}>
              <span className="reports-pipe-dot" style={{ background: '#4F6F9F' }} />
              <div>
                <div className="reports-pipe-stat-card__lbl">Medium Priority</div>
                <div className="reports-pipe-stat-card__val">{priorityStats.med}</div>
              </div>
            </div>

            <div className="reports-pipe-stat-card" onClick={() => openDrillDown('completed')}>
              <span className="reports-pipe-dot" style={{ background: '#5FA77A' }} />
              <div>
                <div className="reports-pipe-stat-card__lbl">Low Priority</div>
                <div className="reports-pipe-stat-card__val">{priorityStats.low}</div>
              </div>
            </div>

            <div className="reports-pipe-stat-card">
              <CheckCircle2 size={18} style={{ color: '#5FA77A' }} />
              <div>
                <div className="reports-pipe-stat-card__lbl">Total Assignments</div>
                <div className="reports-pipe-stat-card__val">{totalTasks}</div>
              </div>
            </div>
          </div>
        </div>
      </AsyncState>

      {/* Interactive Drilldown Detail Modal */}
      {activeFilter && (
        <div className="modal-overlay" onClick={closeDrillDown}>
          <div
            className="drilldown-modal"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="drilldown-modal__header">
              <div className="drilldown-modal__title-wrap">
                <div className="drilldown-modal__icon">
                  <span style={{ fontSize: '1.25rem' }}>{modalMeta.icon}</span>
                </div>
                <div>
                  <h3 className="drilldown-modal__title">{modalMeta.title}</h3>
                  <p className="drilldown-modal__subtitle">{modalMeta.sub}</p>
                </div>
              </div>

              <button
                type="button"
                className="modal__close"
                onClick={closeDrillDown}
                title="Close"
              >
                <X size={20} />
              </button>
            </div>

            {/* Quick In-Modal Search Bar */}
            <div className="drilldown-modal__search">
              <Search size={14} className="drilldown-modal__search-icon" />
              <input
                type="text"
                className="drilldown-modal__search-input"
                placeholder="Search by employee name, task title..."
                value={drillSearch}
                onChange={(e) => setDrillSearch(e.target.value)}
                autoFocus
              />
            </div>

            {/* Task Cards List */}
            <div className="drilldown-modal__list">
              {filteredTasks.length > 0 ? (
                filteredTasks.map((task) => {
                  const empObj = employees.find((e) => e.id === task.assignee.id)
                  const initials = task.assignee.full_name
                    .split(' ')
                    .map((n) => n[0])
                    .join('')
                    .toUpperCase()
                    .slice(0, 2)

                  return (
                    <div className="drilldown-task-card" key={task.id}>
                      {/* Top Row: Assignee Info & Status */}
                      <div className="drilldown-task-card__header">
                        <div className="drilldown-assignee">
                          <div className="drilldown-assignee-avatar">{initials}</div>
                          <div>
                            <div className="drilldown-assignee-name">{task.assignee.full_name}</div>
                            <div className="drilldown-assignee-sub">
                              {empObj?.department ?? 'General'} {empObj?.job_title ? `• ${empObj.job_title}` : ''}
                            </div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <PriorityBadge priority={task.priority} />
                          <StatusBadge status={task.status} isOverdue={task.is_overdue} />
                        </div>
                      </div>

                      {/* Task Title & Description */}
                      <div>
                        <h4 className="drilldown-task-title">{task.title}</h4>
                        {task.description && (
                          <p className="drilldown-task-desc">{task.description}</p>
                        )}
                      </div>

                      {/* Footer: Due Date & Proof Link */}
                      <div className="drilldown-task-card__footer">
                        <DueDateBadge dueDate={task.due_date} status={task.status} />

                        {task.latest_submission?.proof_link && (
                          <a
                            href={task.latest_submission.proof_link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="drilldown-proof-link"
                          >
                            <ExternalLink size={12} />
                            <span>View Deliverable Link</span>
                          </a>
                        )}

                        {task.latest_submission?.attachment_url && !task.latest_submission?.proof_link && (
                          <a
                            href={task.latest_submission.attachment_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="drilldown-proof-link"
                          >
                            <ExternalLink size={12} />
                            <span>View Attachment</span>
                          </a>
                        )}
                      </div>
                    </div>
                  )
                })
              ) : (
                <div className="drilldown-modal__empty">
                  <ListChecks size={32} style={{ opacity: 0.4 }} />
                  <p style={{ fontWeight: 600, margin: 0 }}>No matching deliverables found</p>
                  <span style={{ fontSize: '0.8rem' }}>
                    {drillSearch ? 'Try a different search query' : 'No items under this category yet'}
                  </span>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="drilldown-modal__footer">
              <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
                Showing {filteredTasks.length} deliverables
              </span>
              <div style={{ display: 'flex', gap: '8px' }}>
                <Link to="/manager/tasks" className="btn btn--primary btn--sm" onClick={closeDrillDown}>
                  Manage All Tasks →
                </Link>
                <button type="button" className="btn btn--ghost btn--sm" onClick={closeDrillDown}>
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
