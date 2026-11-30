// Small time helpers shared by the scan pages.

/** Format an ISO timestamp as a local `YYYY-MM-DD HH:MM:SS` string. */
export function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return '-'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '-'
  const pad = (n: number) => String(n).padStart(2, '0')
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
    `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
  )
}

/** Elapsed seconds between two ISO timestamps (or now). Returns null until started. */
export function elapsedSeconds(
  startedIso: string | null | undefined,
  endIso: string | null | undefined,
): number | null {
  if (!startedIso) return null
  const start = new Date(startedIso).getTime()
  if (Number.isNaN(start)) return null
  const end = endIso ? new Date(endIso).getTime() : Date.now()
  if (Number.isNaN(end)) return null
  return Math.max(0, Math.floor((end - start) / 1000))
}

/** `mm:ss` (or `h:mm:ss`) render of a whole number of seconds. */
export function fmtDuration(seconds: number | null): string {
  if (seconds === null) return '-'
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`
}
