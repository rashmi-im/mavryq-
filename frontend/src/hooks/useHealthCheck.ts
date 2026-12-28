import { useEffect, useState } from 'react'
import { getHealth } from '@/services/api'
import type { HealthCheckResponse, RequestState } from '@/types'

interface UseHealthCheckResult {
  data: HealthCheckResponse | null
  state: RequestState
}

/**
 * Pings GET /api/health on mount. Used on the dashboard as a small, honest
 * signal that the frontend and backend are actually wired together, rather
 * than showing static placeholder text.
 */
export function useHealthCheck(): UseHealthCheckResult {
  const [data, setData] = useState<HealthCheckResponse | null>(null)
  const [state, setState] = useState<RequestState>('idle')

  useEffect(() => {
    let cancelled = false
    setState('loading')

    getHealth()
      .then((result) => {
        if (cancelled) return
        setData(result)
        setState('success')
      })
      .catch(() => {
        if (cancelled) return
        setState('error')
      })

    return () => {
      cancelled = true
    }
  }, [])

  return { data, state }
}
