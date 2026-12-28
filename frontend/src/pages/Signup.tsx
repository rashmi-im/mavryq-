import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate, Link } from 'react-router-dom'
import {
  User,
  ShieldCheck,
  Eye,
  EyeOff,
  AlertCircle,
  Sun,
  Moon,
} from 'lucide-react'

import { useAuth } from '@/context/AuthContext'
import { useTheme } from '@/context/ThemeContext'
import { ApiError } from '@/services/api'
import { APP_NAME } from '@/utils/constants'
import type { Role } from '@/types'
import './Signup.css'

export function Signup() {
  const { register, user, status } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()

  // Form State
  const [role, setRole] = useState<Role>('employee')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [department, setDepartment] = useState('Engineering')
  const [jobTitle, setJobTitle] = useState('')

  // UI State
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // If already authenticated, redirect
  if (status === 'authenticated' && user) {
    return <Navigate to={user.role === 'manager' ? '/manager' : '/'} replace />
  }

  // Handle Submit Registration
  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    if (!fullName.trim()) {
      setError('Please enter your full name.')
      return
    }

    const cleanEmail = email.trim().toLowerCase()
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please enter a valid email address.')
      return
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters long for security.')
      return
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match. Please re-check.')
      return
    }

    setSubmitting(true)

    try {
      const newUser = await register({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
        role,
        department: role === 'employee' ? department : undefined,
        job_title: role === 'employee' ? jobTitle.trim() || undefined : undefined,
      })

      navigate(newUser.role === 'manager' ? '/manager' : '/', { replace: true })
    } catch (err: unknown) {
      const message =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Registration failed. Please try again.'
      setError(message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="signup">
      <button
        type="button"

        className="signup__theme-toggle"
        onClick={toggleTheme}
        aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
        title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
      >
        {theme === 'dark' ? <Sun size={20} color="#fbbf24" /> : <Moon size={20} color="#818cf8" />}
      </button>


      <div className="signup__card">
        {/* Plate / Wordmark */}
        <div className="signup__plate">
          <div className="signup__mark" aria-hidden="true">
            <img src="/mavryq-logo.png" alt="MAVRYQ Logo" className="signup__logo-img" />
          </div>
          <div>
            <p className="signup__wordmark">{APP_NAME}</p>
            <p className="signup__wordmark-sub">Create New Account</p>
          </div>
        </div>


        <h1 className="signup__title">Get Started</h1>
        <p className="signup__subtext">
          Sign up with your email address and select your workspace role.
        </p>

        {/* Error Alert */}
        {error && (
          <div className="signup__error" role="alert">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        <form className="signup__form" onSubmit={handleSubmit} noValidate>
          {/* Role Selector */}
          <div className="signup__field">
            <label>Choose Your Role</label>
            <div className="signup__role-selector">
              <button
                type="button"
                className={`role-card ${role === 'employee' ? 'role-card--active' : ''}`}
                onClick={() => setRole('employee')}
              >
                <div className="role-card__header">
                  <span>Employee</span>
                  <User size={16} />
                </div>
                <p className="role-card__desc">
                  View assigned tasks, log date-wise work, and track manager approvals.
                </p>
              </button>

              <button
                type="button"
                className={`role-card ${role === 'manager' ? 'role-card--active' : ''}`}
                onClick={() => setRole('manager')}
              >
                <div className="role-card__header">
                  <span>Manager</span>
                  <ShieldCheck size={16} />
                </div>
                <p className="role-card__desc">
                  Assign tasks to employees, review daily updates, and manage approvals.
                </p>
              </button>
            </div>
          </div>

          {/* Full Name */}
          <div className="signup__field">
            <label htmlFor="full_name">Full Name</label>
            <input
              id="full_name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Alex Chen"
              className="form-input"
              disabled={submitting}
            />
          </div>

          {/* Email */}
          <div className="signup__field">
            <label htmlFor="email">Email Address</label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@gmail.com"
              className="form-input"
              disabled={submitting}
            />
          </div>

          {/* Password and Confirm Password */}
          <div className="signup__row">
            <div className="signup__field">
              <label htmlFor="password">Password</label>
              <div className="signup__password-wrap">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  className="form-input signup__password-input"
                  disabled={submitting}
                />
                <button
                  type="button"
                  className="signup__eye-btn"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            <div className="signup__field">
              <label htmlFor="confirm_password">Confirm Password</label>
              <div className="signup__password-wrap">
                <input
                  id="confirm_password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="form-input signup__password-input"
                  disabled={submitting}
                />
                <button
                  type="button"
                  className="signup__eye-btn"
                  onClick={() => setShowConfirmPassword((p) => !p)}
                  aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                  title={showConfirmPassword ? 'Hide password' : 'Show password'}
                >
                  {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
          </div>

          {/* Employee specific fields */}
          {role === 'employee' && (
            <div className="signup__row">
              <div className="signup__field">
                <label htmlFor="department">Department</label>
                <select
                  id="department"
                  className="form-select"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  disabled={submitting}
                >
                  <option value="Engineering">Engineering</option>
                  <option value="Product">Product</option>
                  <option value="Design">Design</option>
                  <option value="Marketing">Marketing</option>
                  <option value="Operations">Operations</option>
                  <option value="Sales">Sales</option>
                  <option value="HR">HR</option>
                </select>
              </div>

              <div className="signup__field">
                <label htmlFor="job_title">Job Title (Optional)</label>
                <input
                  id="job_title"
                  type="text"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="e.g. Software Engineer"
                  className="form-input"
                  disabled={submitting}
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            className="signup__submit"
            disabled={submitting}
          >
            {submitting ? 'Creating account…' : 'Create Account & Continue'}
          </button>

        </form>

        <div className="signup__footer">
          Already have an account?
          <Link to="/login" className="signup__link">
            Sign in
          </Link>
        </div>
      </div>
    </div>
  )
}
