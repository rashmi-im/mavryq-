import { useCallback, useEffect, useState } from 'react'
import { ApiError } from '@/services/api'

export type AsyncStatus = 'loading' | 'success' | 'error'

interface UseAsyncResult<T> {
  data: T | null
  status: AsyncStatus
  error: string | null
  refetch: () => void
}

/**
 * Wraps a fetcher in loading/success/error state plus a manual refetch
 * trigger. `fetcher` should be memoized by the caller (useCallback) so its
 * real dependencies stay visible to the exhaustive-deps lint rule instead
 * of being hidden behind a second, dynamic deps array.
 */
export function useAsync<T>(fetcher: () => Promise<T>): UseAsyncResult<T> {
  const [data, setData] = useState<T | null>(null)
  const [status, setStatus] = useState<AsyncStatus>('loading')
  const [error, setError] = useState<string | null>(null)
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    let cancelled = false
    setStatus('loading')
    setError(null)

    fetcher()
      .then((result) => {
        if (cancelled) return
        setData(result)
        setStatus('success')
      })
      .catch((err) => {
        if (cancelled) return
        setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.')
        setStatus('error')
      })

    return () => {
      cancelled = true
    }
  }, [fetcher, reloadToken])

  const refetch = useCallback(() => setReloadToken((t) => t + 1), [])

  return { data, status, error, refetch }
}
