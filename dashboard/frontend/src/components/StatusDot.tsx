import type { ScanStatus } from '../api/types'

const STATUS_COLORS: Record<ScanStatus, string> = {
  queued: 'var(--color-muted)',
  running: 'var(--color-accent)',
  enriching: 'var(--color-accent)',
  completed: 'var(--color-ok)',
  failed: 'var(--sev-critical)',
  cancelled: 'var(--color-muted)',
}

/** Colored dot + status word. */
export default function StatusDot({ status }: { status: ScanStatus | string }) {
  const color = STATUS_COLORS[status as ScanStatus] ?? 'var(--color-muted)'
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span
        aria-hidden
        className="inline-block w-1.5 h-1.5 rounded-full"
        style={{ background: color }}
      />
      <span style={{ color }}>{status}</span>
    </span>
  )
}
