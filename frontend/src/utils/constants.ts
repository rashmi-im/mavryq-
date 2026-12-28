export const APP_NAME = 'MAVRYQ'
export const APP_SHORT_NAME = 'MAVRYQ'

/**
 * Base URL for API requests. In development, Vite proxies "/api" to the
 * FastAPI backend (see vite.config.ts), so a relative path works both in
 * dev and once the app is served behind a reverse proxy in production.
 */
export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  (typeof window !== 'undefined' && window.location.hostname.includes('onrender.com')
    ? 'https://nytarra-employee.onrender.com/api'
    : '/api')

export const BACKEND_SERVER_URL =
  import.meta.env.VITE_BACKEND_URL ||
  (typeof window !== 'undefined' && window.location.hostname.includes('onrender.com')
    ? 'https://nytarra-employee.onrender.com'
    : 'http://localhost:8000')

export function getAttachmentUrl(url: string | null | undefined): string {
  if (!url) return ''
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) return url
  return `${BACKEND_SERVER_URL}${url.startsWith('/') ? '' : '/'}${url}`
}
