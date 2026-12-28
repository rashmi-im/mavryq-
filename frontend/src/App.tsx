import { useState } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { AppLayout } from '@/layouts/AppLayout'
import { ProtectedRoute } from '@/components/ProtectedRoute'
import { SplashScreen } from '@/components/SplashScreen'
import { Login } from '@/pages/Login'
import { Signup } from '@/pages/Signup'
import { ForgotPassword } from '@/pages/ForgotPassword'
import { Dashboard } from '@/pages/Dashboard'
import { Tasks } from '@/pages/Tasks'
import { DailyUpdates } from '@/pages/DailyUpdates'
import { Analytics } from '@/pages/Analytics'
import { Profile } from '@/pages/Profile'
import { ManagerDashboard } from '@/pages/manager/ManagerDashboard'
import { ManagerEmployees } from '@/pages/manager/ManagerEmployees'
import { ManagerTasks } from '@/pages/manager/ManagerTasks'
import { ManagerDailyUpdates } from '@/pages/manager/ManagerDailyUpdates'
import { ManagerAnalyticsPage } from '@/pages/manager/ManagerAnalyticsPage'
import { ManagerReports } from '@/pages/manager/ManagerReports'
import { employeeNavItems, managerNavItems } from '@/utils/navigation'

function App() {
  const [showSplash, setShowSplash] = useState(true)

  function handleSplashComplete() {
    setShowSplash(false)
  }


  return (
    <>
      {showSplash && <SplashScreen onComplete={handleSplashComplete} />}
      <Routes>
        <Route path="/index.html" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />



      {/* Employee area — frontend-gated by ProtectedRoute, backend-enforced

          by require_role(RoleName.EMPLOYEE) on every /tasks/me* endpoint. */}
      <Route element={<ProtectedRoute allowedRole="employee" />}>
        <Route element={<AppLayout navItems={employeeNavItems} roleLabel="Employee" />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/tasks" element={<Tasks />} />
          <Route path="/completed" element={<Tasks />} />
          <Route path="/daily-updates" element={<DailyUpdates />} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/profile" element={<Profile />} />
        </Route>
      </Route>

      {/* Manager area — frontend-gated by ProtectedRoute, backend-enforced
          by require_manager on every /manager/* endpoint. */}
      <Route element={<ProtectedRoute allowedRole="manager" />}>
        <Route element={<AppLayout navItems={managerNavItems} roleLabel="Manager" />}>
          <Route path="/manager" element={<ManagerDashboard />} />
          <Route path="/manager/employees" element={<ManagerEmployees />} />
          <Route path="/manager/tasks" element={<ManagerTasks />} />
          <Route path="/manager/daily-updates" element={<ManagerDailyUpdates />} />
          <Route path="/manager/analytics" element={<ManagerAnalyticsPage />} />
          <Route path="/manager/reports" element={<ManagerReports />} />
          <Route path="/manager/profile" element={<Profile />} />
        </Route>
      </Route>

      {/* Catch-all fallback for /index.html and unknown paths */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </>
  )
}

export default App

