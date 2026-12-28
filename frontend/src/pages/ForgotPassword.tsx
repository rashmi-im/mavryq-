import { useState, useEffect, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Send,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Sun,
  Moon,
} from 'lucide-react'

import { useTheme } from '@/context/ThemeContext'
import { sendForgotPasswordOTP, resetPassword, ApiError } from '@/services/api'
import { APP_NAME } from '@/utils/constants'
import './ForgotPassword.css'

export function ForgotPassword() {
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const [error, setError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null)

  const [sendingOtp, setSendingOtp] = useState(false)
  const [otpSent, setOtpSent] = useState(false)
  const [countdown, setCountdown] = useState(0)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (countdown <= 0) return
    const timer = setInterval(() => {
      setCountdown((prev) => prev - 1)
    }, 1000)
    return () => clearInterval(timer)
  }, [countdown])

  async function handleSendOTP() {
    if (!email.trim() || !email.includes('@')) {
      setError('Please enter your email address first.')
      return
    }

    try {
      setError(null)
      setSendingOtp(true)
      const res = await sendForgotPasswordOTP({ email: email.trim().toLowerCase() })
      setOtpSent(true)
      setCountdown(60)
      setSuccessMessage(res.message)
      if (res.dev_otp) {
        setDevOtpHint(res.dev_otp)
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send verification code. Please try again.')
    } finally {
      setSendingOtp(false)
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address.')
      return
    }

    if (!otp.trim() || otp.trim().length !== 6) {
      setError('Please enter the 6-digit verification code received on your email.')
      return
    }

    if (!newPassword || newPassword.length < 6) {
      setError('New password must be at least 6 characters long.')
      return
    }

    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.')
      return
    }

    try {
      setSubmitting(true)
      const res = await resetPassword({
        email: email.trim().toLowerCase(),
        otp: otp.trim(),
        new_password: newPassword,
      })

      setSuccessMessage(res.message)
      window.setTimeout(() => {
        navigate('/login', { replace: true })
      }, 2500)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Password reset failed. Please check your OTP and try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="forgot-pwd">
      <button
        type="button"

        className="forgot-pwd__theme-toggle"
        onClick={toggleTheme}
        aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
        title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
      >
        {theme === 'dark' ? <Sun size={20} color="#fbbf24" /> : <Moon size={20} color="#818cf8" />}
      </button>


      <div className="forgot-pwd__card">
        <div className="forgot-pwd__plate">
          <div className="forgot-pwd__mark" aria-hidden="true">
            <img src="/mavryq-logo.png" alt="MAVRYQ Logo" className="forgot-pwd__logo-img" />
          </div>
          <div>
            <p className="forgot-pwd__wordmark">{APP_NAME}</p>
            <p className="forgot-pwd__wordmark-sub">Password Recovery</p>
          </div>
        </div>


        <h1 className="forgot-pwd__title">Reset Password</h1>
        <p className="forgot-pwd__subtext">
          Enter your registered email address to receive a 6-digit reset code.
        </p>

        {error && (
          <div className="forgot-pwd__error" role="alert">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        {successMessage && (
          <div className="forgot-pwd__success">
            <CheckCircle2 size={16} />
            <div>
              <span>{successMessage}</span>
              {devOtpHint && (
                <div style={{ marginTop: '3px', fontWeight: 600 }}>
                  🔑 Local Dev OTP: <span style={{ textDecoration: 'underline' }}>{devOtpHint}</span>
                </div>
              )}
            </div>
          </div>
        )}

        <form className="forgot-pwd__form" onSubmit={handleSubmit} noValidate>
          {/* Email + Send OTP */}
          <div className="forgot-pwd__field">
            <label htmlFor="reset-email">Email Address</label>
            <div className="forgot-pwd__input-with-btn">
              <input
                id="reset-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@gmail.com"
                className="form-input"
                disabled={submitting}
              />
              <button
                type="button"
                className="forgot-pwd__otp-btn"
                onClick={handleSendOTP}
                disabled={sendingOtp || countdown > 0 || submitting}
              >
                <Send size={13} />
                {sendingOtp
                  ? 'Sending…'
                  : countdown > 0
                  ? `Resend (${countdown}s)`
                  : otpSent
                  ? 'Resend OTP'
                  : 'Send OTP'}
              </button>
            </div>
          </div>

          {/* OTP Code */}
          <div className="forgot-pwd__field">
            <label htmlFor="reset-otp">6-Digit Verification Code</label>
            <input
              id="reset-otp"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="e.g. 849201"
              className="form-input"
              style={{ letterSpacing: '4px', fontFamily: 'monospace', fontWeight: 700 }}
              disabled={submitting}
            />
          </div>

          {/* New Password */}
          <div className="forgot-pwd__field">
            <label htmlFor="reset-new-password">New Password</label>
            <div className="forgot-pwd__input-wrap">
              <input
                id="reset-new-password"
                type={showPassword ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="form-input"
                disabled={submitting}
              />
              <button
                type="button"
                className="forgot-pwd__eye-btn"
                onClick={() => setShowPassword((p) => !p)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {/* Confirm New Password */}
          <div className="forgot-pwd__field">
            <label htmlFor="reset-confirm-password">Confirm New Password</label>
            <div className="forgot-pwd__input-wrap">
              <input
                id="reset-confirm-password"
                type={showConfirmPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat new password"
                className="form-input"
                disabled={submitting}
              />
              <button
                type="button"
                className="forgot-pwd__eye-btn"
                onClick={() => setShowConfirmPassword((p) => !p)}
                aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
              >
                {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="forgot-pwd__submit"
            disabled={submitting}
          >
            {submitting ? 'Resetting Password…' : 'Reset Password & Continue'}
          </button>
        </form>

        <div className="forgot-pwd__footer">
          Remember your password?
          <Link to="/login" className="forgot-pwd__link">
            Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  )
}
