import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import type { LucideIcon } from 'lucide-react'

/** Skeleton shimmer block — replaces plain "loading..." text. */
export function Skeleton({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div className={className} aria-busy="true" aria-live="polite">
      {Array.from({ length: lines }).map((_, i) => (
        <div
          key={i}
          className="skeleton mb-2"
          style={{ height: 14, width: `${88 - i * 14}%` }}
        />
      ))}
      <span className="sr-only">loading</span>
    </div>
  )
}

/** Designed empty state: icon + one-liner + primary action. */
export function EmptyState({
  icon: Icon,
  message,
  action,
}: {
  icon: LucideIcon
  message: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-10 gap-2 px-4">
      <Icon size={22} strokeWidth={1.5} style={{ color: 'var(--muted)' }} aria-hidden />
      <p className="text-muted m-0 font-sans text-body">{message}</p>
      {action && <div className="mt-1">{action}</div>}
    </div>
  )
}

/** Real error line + retry. */
export function ErrorLine({
  error,
  onRetry,
}: {
  error: { message: string }
  onRetry?: () => void
}) {
  return (
    <div
      role="alert"
      className="py-2 text-crit font-mono text-meta flex items-center gap-3 flex-wrap"
    >
      <span>error: {error.message}</span>
      {onRetry && (
        <button type="button" className="btn sm" onClick={onRetry}>
          retry
        </button>
      )}
    </div>
  )
}

/** Muted "waiting for data" note for charts with no data yet. */
export function ChartEmpty({ message }: { message: string }) {
  return (
    <div
      className="flex items-center justify-center text-muted font-mono text-meta"
      style={{ minHeight: 160 }}
    >
      {message}
    </div>
  )
}

/** Slide-in + 1s highlight fade for newly arriving rows. */
export function FlashRow({ children }: { children: ReactNode }) {
  return (
    <motion.tr
      initial={{ opacity: 0, y: -6, backgroundColor: 'rgba(54, 123, 240, 0.16)' }}
      animate={{
        opacity: 1,
        y: 0,
        backgroundColor: [
          'rgba(54, 123, 240, 0.16)',
          'rgba(54, 123, 240, 0.16)',
          'rgba(54, 123, 240, 0)',
        ],
      }}
      transition={{
        opacity: { duration: 0.2 },
        y: { duration: 0.2 },
        backgroundColor: { duration: 1, ease: 'easeOut' },
      }}
    >
      {children}
    </motion.tr>
  )
}
