/**
 * Utility functions for exporting Manager Reports to CSV and PDF.
 */
import type { DailyUpdate, EmployeeRosterEntry, ManagerOverview, Task } from '@/types'

/**
 * Escapes values for safe CSV inclusion.
 */
function escapeCsv(val: unknown): string {
  if (val === null || val === undefined) return '""'
  const str = String(val).replace(/"/g, '""')
  return `"${str}"`
}

/**
 * Downloads a CSV string as a file in the browser.
 */
function downloadBlob(content: string, filename: string, mimeType = 'text/csv;charset=utf-8;') {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

/**
 * Exports complete Performance & Team Velocity Report to CSV.
 */
export function exportPerformanceReportCSV({
  summary,
  employees,
  tasks,
}: {
  summary: ManagerOverview | null
  employees: EmployeeRosterEntry[]
  tasks: Task[]
}) {
  const today = new Date().toISOString().split('T')[0]
  const rows: string[] = []

  // Header & Metadata
  rows.push(['MAVRYQ - EXECUTIVE PERFORMANCE & OUTPUT REPORT'].map(escapeCsv).join(','))
  rows.push([`Generated On: ${new Date().toLocaleString()}`].map(escapeCsv).join(','))
  rows.push('')

  // Section 1: Executive KPI Metrics
  rows.push(['EXECUTIVE SUMMARY METRICS'].map(escapeCsv).join(','))
  rows.push(['Metric', 'Value'].map(escapeCsv).join(','))
  rows.push(['Total Assigned Tasks', summary?.total_tasks ?? tasks.length].map(escapeCsv).join(','))
  rows.push(['Completed Deliverables', summary?.completed_tasks ?? tasks.filter((t) => t.status === 'completed').length].map(escapeCsv).join(','))
  rows.push(['In-Progress Tasks', summary?.in_progress_tasks ?? tasks.filter((t) => t.status === 'in_progress').length].map(escapeCsv).join(','))
  rows.push(['Pending Queue', summary?.pending_tasks ?? tasks.filter((t) => t.status === 'pending').length].map(escapeCsv).join(','))
  rows.push(['Overdue Deadlines', summary?.overdue_tasks ?? tasks.filter((t) => t.is_overdue).length].map(escapeCsv).join(','))
  const overallTotal = summary?.total_tasks ?? tasks.length
  rows.push(['Overall Completion Rate', overallTotal > 0 ? `${summary?.team_completion_rate ?? 0}%` : 'No tasks yet'].map(escapeCsv).join(','))
  rows.push(['Active Team Size', employees.length].map(escapeCsv).join(','))
  rows.push('')

  // Section 2: Department Velocity Breakdown
  rows.push(['DEPARTMENT PERFORMANCE BREAKDOWN'].map(escapeCsv).join(','))
  rows.push(['Department', 'Headcount', 'Total Tasks', 'Completed', 'Completion Rate'].map(escapeCsv).join(','))

  const deptMap = new Map<string, { total: number; completed: number; headcount: number }>()
  const empDeptMap = new Map<number, string>()

  employees.forEach((emp) => {
    const dept = emp.department?.trim() || 'General'
    empDeptMap.set(emp.id, dept)
    const curr = deptMap.get(dept) || { total: 0, completed: 0, headcount: 0 }
    curr.headcount += 1
    curr.total += emp.total_tasks
    curr.completed += emp.completed_tasks
    deptMap.set(dept, curr)
  })

  deptMap.forEach((stats, dept) => {
    const rate = stats.total > 0 ? `${Math.round((stats.completed / stats.total) * 100)}%` : 'No tasks yet'
    rows.push([dept, stats.headcount, stats.total, stats.completed, rate].map(escapeCsv).join(','))
  })
  rows.push('')

  // Section 3: Employee Roster Performance
  rows.push(['TEAM MEMBERS ROSTER & CAPACITY'].map(escapeCsv).join(','))
  rows.push(['Employee Name', 'Email', 'Department', 'Job Title', 'Total Tasks', 'Completed', 'In Progress', 'Pending', 'Overdue', 'Completion Rate'].map(escapeCsv).join(','))
  employees.forEach((emp) => {
    const rate = emp.total_tasks > 0 ? `${Math.round((emp.completed_tasks / emp.total_tasks) * 100)}%` : 'No tasks yet'
    rows.push([
      emp.full_name,
      emp.email,
      emp.department || 'N/A',
      emp.job_title || 'N/A',
      emp.total_tasks,
      emp.completed_tasks,
      emp.in_progress_tasks,
      emp.pending_tasks,
      emp.overdue_tasks,
      rate,
    ].map(escapeCsv).join(','))
  })
  rows.push('')

  // Section 4: Detailed Task Deliverables Log
  rows.push(['ALL DELIVERABLES & TASK LOGS'].map(escapeCsv).join(','))
  rows.push(['Task ID', 'Title', 'Assignee', 'Department', 'Status', 'Priority', 'Assigned Date', 'Due Date', 'Overdue', 'Blocker Note'].map(escapeCsv).join(','))
  tasks.forEach((t) => {
    const dept = empDeptMap.get(t.assignee.id) || 'General'
    rows.push([
      `#TASK-${t.id}`,
      t.title,
      t.assignee.full_name,
      dept,
      t.status.toUpperCase(),
      t.priority.toUpperCase(),
      t.assigned_date,
      t.due_date || 'N/A',
      t.is_overdue ? 'YES' : 'NO',
      t.blocker_note || 'None',
    ].map(escapeCsv).join(','))
  })

  const csvContent = '\uFEFF' + rows.join('\r\n')
  downloadBlob(csvContent, `mavryq_performance_report_${today}.csv`)
}

/**
 * Exports Completed Deliverables to CSV.
 */
export function exportCompletedTasksCSV(tasks: Task[]) {
  const today = new Date().toISOString().split('T')[0]
  const completed = tasks.filter((t) => t.status === 'completed')
  const rows: string[] = []

  rows.push(['MAVRYQ - COMPLETED DELIVERABLES AUDIT LOG'].map(escapeCsv).join(','))
  rows.push([`Generated On: ${new Date().toLocaleString()}`].map(escapeCsv).join(','))
  rows.push([`Total Completed: ${completed.length}`].map(escapeCsv).join(','))
  rows.push('')

  rows.push(['Task ID', 'Deliverable Title', 'Completed By', 'Priority', 'Assigned Date', 'Due Date', 'Deliverable Proof Link', 'Deliverable Notes'].map(escapeCsv).join(','))
  completed.forEach((t) => {
    rows.push([
      `#TASK-${t.id}`,
      t.title,
      t.assignee.full_name,
      t.priority.toUpperCase(),
      t.assigned_date,
      t.due_date || 'N/A',
      t.latest_submission?.proof_link || 'None',
      t.latest_submission?.notes || 'None',
    ].map(escapeCsv).join(','))
  })

  const csvContent = '\uFEFF' + rows.join('\r\n')
  downloadBlob(csvContent, `mavryq_completed_tasks_${today}.csv`)
}

/**
 * Exports Daily Work Logs to CSV.
 */
export function exportDailyWorkLogsCSV(logs: DailyUpdate[]) {
  const today = new Date().toISOString().split('T')[0]
  const rows: string[] = []

  rows.push(['MAVRYQ - DAILY WORK LOGS AUDIT'].map(escapeCsv).join(','))
  rows.push([`Generated On: ${new Date().toLocaleString()}`].map(escapeCsv).join(','))
  rows.push([`Total Logs: ${logs.length}`].map(escapeCsv).join(','))
  rows.push('')

  rows.push(['Log ID', 'Date', 'Employee Name', 'Email', 'Task Associated', 'Work Description', 'Hours Spent', 'Status', 'Manager Feedback', 'Proof Link'].map(escapeCsv).join(','))
  logs.forEach((log) => {
    rows.push([
      `#LOG-${log.id}`,
      log.date,
      log.employee_name,
      log.employee_email || 'N/A',
      log.task_title || 'General Update',
      log.description,
      log.hours_spent ?? 'N/A',
      log.status.toUpperCase(),
      log.manager_feedback || 'None',
      log.proof_link || 'None',
    ].map(escapeCsv).join(','))
  })

  const csvContent = '\uFEFF' + rows.join('\r\n')
  downloadBlob(csvContent, `mavryq_daily_work_logs_${today}.csv`)
}

/**
 * Triggers clean browser print-to-PDF dialog.
 */
export function exportExecutiveReportPDF() {
  window.print()
}
