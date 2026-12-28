import {
  LayoutDashboard,
  ListChecks,
  CheckCircle2,
  BarChart3,
  UserCircle,
  Users,
  ClipboardList,
  FileBarChart,
  CalendarClock,
} from 'lucide-react'
import type { NavItem } from '@/types'

/**
 * Two separate nav trees — one per role — rather than one list filtered by
 * a `managerOnly` flag. Route-level protection (see ProtectedRoute +
 * backend require_role) is what actually enforces access; keeping the nav
 * config split just means there's no employee-only list that happens to
 * contain a manager link to hide in the first place.
 */
export const employeeNavItems: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', path: '/', icon: LayoutDashboard },
  { id: 'tasks', label: 'Tasks', path: '/tasks', icon: ListChecks },
  { id: 'completed', label: 'Completed', path: '/completed', icon: CheckCircle2 },
  { id: 'daily-updates', label: 'Daily Updates', path: '/daily-updates', icon: CalendarClock },
  { id: 'analytics', label: 'Analytics', path: '/analytics', icon: BarChart3 },
  { id: 'profile', label: 'Profile', path: '/profile', icon: UserCircle },
]

export const managerNavItems: NavItem[] = [
  { id: 'manager-dashboard', label: 'Dashboard', path: '/manager', icon: LayoutDashboard },
  { id: 'manager-employees', label: 'Employees', path: '/manager/employees', icon: Users },
  { id: 'manager-tasks', label: 'Tasks', path: '/manager/tasks', icon: ClipboardList },
  { id: 'manager-daily-updates', label: 'Daily Updates', path: '/manager/daily-updates', icon: CalendarClock },
  { id: 'manager-analytics', label: 'Analytics', path: '/manager/analytics', icon: BarChart3 },
  { id: 'manager-reports', label: 'Reports', path: '/manager/reports', icon: FileBarChart },
  { id: 'profile', label: 'Profile', path: '/manager/profile', icon: UserCircle },
]

