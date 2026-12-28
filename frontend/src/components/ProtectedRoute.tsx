import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import type { Role } from '@/types'
import './ProtectedRoute.css'

interface ProtectedRouteProps {
  allowedRole: Role
}

/**
 * Frontend route guard. This is a UX convenience only — it hides pages the
 * signed-in user shouldn't see and bounces mismatched roles to their own
 * home. It is NOT the security boundary: every API call is independently
 * checked by the backend (see backend/app/api/deps.py::require_role), so
 * even a manually-typed URL or a modified client can't read data this
 * component would have hidden.
 */
export function ProtectedRoute({ allowedRole }: ProtectedRouteProps) {
  const { user, status } = useAuth()

  if (status === 'loading') {
    return (
      <div className="route-loading" role="status" aria-live="polite">
        <div className="route-loading__spinner" aria-hidden="true" />
        <span>Loading…</span>
      </div>
    )
  }

  if (status === 'unauthenticated' || !user) {
    return <Navigate to="/login" replace />
  }

  if (user.role !== allowedRole) {
    return <Navigate to={user.role === 'manager' ? '/manager' : '/'} replace />
  }

  return <Outlet />
}
