import type { Severity, ScanStatus, FindingStatus } from '../../api/types'

const SEV_LABELS: Record<Severity, string> = {
  critical: 'CRIT',
  high: 'HIGH',
  medium: 'MED',
  low: 'LOW',
  info: 'INFO',
}

/** Colored severity pill with tinted background + matching border. */
export function SeverityPill({ severity }: { severity: Severity | string }) {
  const sev = severity as Severity
  const label = SEV_LABELS[sev] ?? String(severity).toUpperCase().slice(0, 4)
  const color = `var(--sev-${sev ?? 'info'}, var(--sev-info))`
  // translucent tint of the severity color as background
  const bgMap: Record<string, string> = {
    critical: 'rgba(255, 77, 79, 0.12)',
    high: 'rgba(255, 140, 66, 0.12)',
    medium: 'rgba(245, 197, 66, 0.12)',
    low: 'rgba(77, 163, 255, 0.12)',
    info: 'rgba(125, 138, 160, 0.14)',
  }
  return (
    <span
      className="sev-pill"
      style={{ color, borderColor: color, background: bgMap[sev] ?? bgMap.info }}
    >
      {label}
    </span>
  )
}

const STATUS_COLORS: Record<string, string> = {
  queued: 'var(--muted)',
  running: 'var(--accent)',
  enriching: 'var(--accent)',
  completed: 'var(--success)',
  failed: 'var(--sev-critical)',
  cancelled: 'var(--muted)',
  open: 'var(--accent)',
  in_progress: 'var(--sev-medium)',
  resolved: 'var(--success)',
  false_positive: 'var(--muted)',
  accepted_risk: 'var(--sev-low)',
}

/** Colored dot + status word. Running gets a pulsing blue dot. */
export function StatusPill({ status }: { status: ScanStatus | FindingStatus | string }) {
  const color = STATUS_COLORS[status] ?? 'var(--muted)'
  const live = status === 'running' || status === 'enriching' || status === 'open'
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap font-sans text-meta font-medium">
      <span
        className={live ? 'dot pulse-blue' : 'dot'}
        style={live ? undefined : { background: color }}
        aria-hidden
      />
      <span style={{ color }}>{String(status).replace('_', ' ')}</span>
    </span>
  )
}

/** Online / offline / degraded indicator dot. */
export function StatusDot({
  state,
}: {
  state: 'online' | 'offline' | 'degraded'
}) {
  const color =
    state === 'online' ? 'var(--success)' : state === 'degraded' ? 'var(--sev-medium)' : 'var(--sev-critical)'
  return (
    <span className="inline-flex items-center gap-1.5 font-sans text-meta">
      <span
        className={state === 'online' ? 'dot pulse-green' : 'dot'}
        style={state === 'online' ? undefined : { background: color }}
        aria-hidden
      />
      <span style={{ color }}>{state}</span>
    </span>
  )
}

/** Detected target-type badge for the scan form. */
export function TypeBadge({ kind }: { kind: string }) {
  return (
    <span
      className="inline-flex items-center font-mono text-meta font-bold px-2 py-0.5 rounded-btn"
      style={{
        color: 'var(--accent-hover)',
        background: 'var(--accent-glow)',
        border: '1px solid var(--accent)',
      }}
    >
      {kind}
    </span>
  )
}
