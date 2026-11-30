import type { ReactNode } from 'react'

/** `no scans yet. run one: [ new scan ]` — real empty state, no filler. */
export default function EmptyState({ children }: { children: ReactNode }) {
  return <div className="text-muted py-3">{children}</div>
}

/** `loading...` skeleton text (all lists use this while fetching). */
export function LoadingText({ label = 'loading' }: { label?: string }) {
  return (
    <div className="py-3 text-muted">
      <span className="loading-text">{label}</span>
    </div>
  )
}

/** Real error line + [ retry ]. */
export function ErrorLine({
  error,
  onRetry,
}: {
  error: { message: string }
  onRetry?: () => void
}) {
  return (
    <div className="py-2 text-crit" role="alert">
      error: {error.message}
      {onRetry && (
        <span className="ml-2">
          <button type="button" className="tbtn" onClick={onRetry}>
            {'['}&nbsp;retry&nbsp;{']'}
          </button>
        </span>
      )}
    </div>
  )
}
