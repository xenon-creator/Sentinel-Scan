import type { Severity } from '../api/types'

const LABELS: Record<Severity, string> = {
  critical: 'CRIT',
  high: 'HIGH',
  medium: 'MED',
  low: 'LOW',
  info: 'INFO',
}

/** Colored severity text tag: CRIT / HIGH / MED / LOW / INFO. */
export default function SeverityTag({ severity }: { severity: Severity }) {
  const unknown = !(severity in LABELS)
  const label = unknown ? (severity.toUpperCase().slice(0, 4)) : LABELS[severity]
  const color = unknown
    ? 'var(--sev-info)'
    : `var(--sev-${severity === 'medium' ? 'medium' : severity})`
  return (
    <span style={{ color }} className="whitespace-nowrap font-medium">
      {label}
    </span>
  )
}
