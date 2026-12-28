import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate, Link } from 'react-router-dom'
import { Mail, Eye, EyeOff, Sun, Moon } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useTheme } from '@/context/ThemeContext'
import { ApiError } from '@/services/api'
import { APP_NAME } from '@/utils/constants'
import './Login.css'

export function Login() {
  const { login, user, status } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (status === 'authenticated' && user) {
    return <Navigate to={user.role === 'manager' ? '/manager' : '/'} replace />
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    const cleanEmail = email.trim().toLowerCase()
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please enter a valid email address.')
      return
    }

    setSubmitting(true)
    try {
      const loggedInUser = await login({ email: cleanEmail, password })
      navigate(loggedInUser.role === 'manager' ? '/manager' : '/', { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Invalid email or password. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="liquid-auth">
      {/* Animated misty landscape & floating light motes */}
      <div className="liquid-bg-motion" aria-hidden="true" />
      <div className="liquid-mist liquid-mist--1" aria-hidden="true" />
      <div className="liquid-mist liquid-mist--2" aria-hidden="true" />
      <div className="liquid-motes" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
      </div>

      {/* Floating Frosted Glass Theme Switcher */}
      <button
        type="button"

        className="liquid-theme-toggle"
        onClick={toggleTheme}
        aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
        title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
      >
        {theme === 'dark' ? <Sun size={20} className="liquid-theme-icon--sun" /> : <Moon size={20} className="liquid-theme-icon--moon" />}
      </button>

      {/* Liquid Glassmorphic Card */}
      <div className="liquid-glass-card">
        <div className="liquid-card-sheen" aria-hidden="true" />
        {/* Brand Header */}
        <div className="liquid-plate">
          <div className="liquid-logo-box">
            <img src="/mavryq-logo.png" alt="MAVRYQ Logo" className="liquid-logo-img" />
            <div className="liquid-logo-glint" aria-hidden="true" />
          </div>
          <div>
            <h2 className="liquid-brand-name">{APP_NAME}</h2>
            <span className="liquid-brand-sub">Workspace</span>
          </div>
        </div>

        <h1 className="liquid-title">Login</h1>
        <p className="liquid-subtitle">Enter your credentials to access your portal.</p>

        <form className="liquid-form" onSubmit={handleSubmit} noValidate>
          {error && (
            <div className="liquid-error" role="alert">
              {error}
            </div>
          )}

          {/* Email Input Field */}
          <div className="liquid-field-wrap">
            <input
              id="email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@gmail.com"
              className="liquid-input"
            />
            <Mail size={18} className="liquid-input-icon" />
          </div>

          {/* Password Input Field */}
          <div className="liquid-field-wrap">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="liquid-input"
            />
            <button
              type="button"
              className="liquid-eye-btn"
              onClick={() => setShowPassword((p) => !p)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              title={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

          {/* Remember Me & Forgot Password Row */}
          <div className="liquid-row">
            <label className="liquid-checkbox-label">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="liquid-checkbox"
              />
              <span>Remember me</span>
            </label>
            <Link to="/forgot-password" className="liquid-forgot-link">
              Forgot Password?
            </Link>
          </div>

          {/* Solid White Pill Action Button */}
          <button type="submit" className="liquid-btn" disabled={submitting}>
            {submitting ? 'Authenticating…' : 'Login'}
          </button>
        </form>

        {/* Footer Link */}
        <div className="liquid-footer">
          Don't have an account?{' '}
          <Link to="/signup" className="liquid-footer-link">
            Register
          </Link>
        </div>
      </div>
    </div>
  )
}
