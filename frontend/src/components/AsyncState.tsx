import type { ReactNode } from 'react'
import type { AsyncStatus } from '@/hooks/useAsync'

interface AsyncStateProps {
  status: AsyncStatus
  error: string | null
  isEmpty?: boolean
  emptyTitle?: string
  emptyDescription?: string
  children: ReactNode
}

/**
 * Shared loading / error / empty wrapper so every dashboard panel handles
 * these three states the same way instead of re-implementing them.
 */
export function AsyncState({
  status,
  error,
  isEmpty,
  emptyTitle = 'Nothing to show yet',
  emptyDescription,
  children,
}: AsyncStateProps) {
  if (status === 'loading') {
    return (
      <div className="state-block" role="status" aria-live="polite">
        <p>Loading…</p>
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div className="state-block state-block--error" role="alert">
        <p>Couldn't load this data</p>
        {error && <span>{error}</span>}
      </div>
    )
  }

  if (isEmpty) {
    return (
      <div className="state-block">
        <p>{emptyTitle}</p>
        {emptyDescription && <span>{emptyDescription}</span>}
      </div>
    )
  }

  return <>{children}</>
}
