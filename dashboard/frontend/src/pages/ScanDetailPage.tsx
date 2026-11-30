import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Download, TriangleAlert } from 'lucide-react'
import { isTerminalScanStatus, reportUrl } from '../api/client'
import { useCancelScan, useFindings, useScan } from '../api/hooks'
import type { Scan, ScanLogEntry, Severity } from '../api/types'
import { FlashRow, Skeleton } from '../components/ui/Feedback'
import { ErrorLine } from '../components/ui/Feedback'
import Panel, { PageHeader } from '../components/ui/Panel'
import { SeverityPill, StatusPill } from '../components/ui/Badges'
import { TextButton, LinkButton } from '../components/ui/Buttons'
import LogStream from '../components/ui/LogStream'
import { AnimatedNumber } from '../components/ui/AnimatedNumber'
import { elapsedSeconds, fmtDateTime, fmtDuration } from '../lib/time'

const SEVERITIES: Severity[] = ['critical', 'high', 'medium', 'low', 'info']

/** Live elapsed timer, re-rendered every second. */
function useTick(active: boolean) {
  const [, setTick] = useState(0)
  useEffect(() => {
    if (!active) return
    const t = window.setInterval(() => setTick((v) => v + 1), 1000)
    return () => window.clearInterval(t)
  }, [active])
}

/** Animated SVG check that draws in on completion. */
function SuccessCheck() {
  return (
    <motion.svg width={18} height={18} viewBox="0 0 24 24" aria-hidden>
      <motion.path
        d="M4 12.5l5 5L20 6.5"
        fill="none"
        stroke="var(--success)"
        strokeWidth={2.5}
        strokeLinecap="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.4, ease: 'easeOut' }}
      />
    </motion.svg>
  )
}

function HeaderKV({ scan }: { scan: Scan }) {
  const ended = scan.completed_at ?? null
  const isLive = !isTerminalScanStatus(scan.status)
  useTick(isLive)
  const elapsed = elapsedSeconds(scan.started_at, ended)
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 m-0 font-sans">
      <dt className="text-muted text-meta">target</dt>
      <dd className="m-0 font-mono text-body break-all flex items-center gap-2">
        {scan.target}
        {isLive && (
          <span className="radar" title="scan running">
            <span className="radar-core" />
          </span>
        )}
      </dd>
      <dt className="text-muted text-meta">scanners</dt>
      <dd className="m-0 font-mono text-body">{scan.scan_types.join(' + ')}</dd>
      <dt className="text-muted text-meta">status</dt>
      <dd className="m-0">
        <StatusPill status={scan.status} />
      </dd>
      <dt className="text-muted text-meta">elapsed</dt>
      <dd className="m-0 font-mono text-body">
        {fmtDuration(elapsed)}
        {scan.completed_at && (
          <span className="text-muted text-meta"> · completed {fmtDateTime(scan.completed_at).slice(11, 19)}</span>
        )}
      </dd>
    </dl>
  )
}

export default function ScanDetailPage() {
  const { scanId = '' } = useParams()
  const scan = useScan(scanId)
  const cancelScan = useCancelScan()
  const [cancelError, setCancelError] = useState<string | null>(null)

  const status = scan.data?.status
  const running = status === 'running' || status === 'queued' || status === 'enriching'

  const findings = useFindings({ scan_id: scanId, page: 1, limit: 500 })

  // derive the phase timeline from real log entries
  const phases = useMemo(() => {
    const logs: ScanLogEntry[] = scan.data?.logs ?? []
    const seen: { phase: string; ts: string; message: string }[] = []
    for (const l of logs) {
      if (!l.phase) continue
      if (seen.length === 0 || seen[seen.length - 1].phase !== l.phase) {
        seen.push({ phase: l.phase, ts: l.ts, message: l.message })
      }
    }
    return seen
  }, [scan.data?.logs])

  if (scan.isLoading) return <Skeleton lines={8} className="max-w-3xl" />
  if (scan.isError) {
    return <ErrorLine error={scan.error} onRetry={() => scan.refetch()} />
  }
  if (!scan.data) return null
  const s = scan.data

  const findList = findings.data?.data ?? []
  const counts: Record<Severity, number> = { critical: 0, high: 0, medium: 0, low: 0, info: 0 }
  for (const f of findList) counts[f.severity] = (counts[f.severity] ?? 0) + 1

  const doCancel = async () => {
    setCancelError(null)
    try {
      await cancelScan.mutateAsync(s.scan_id)
    } catch (err) {
      setCancelError(err instanceof Error ? err.message : String(err))
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={s.target}
        subtitle={`scan ${s.scan_id.slice(0, 8)} · ${s.scan_types.join(' + ')}`}
        actions={
          running ? (
            <TextButton
              label={cancelScan.isPending ? 'stopping…' : 'stop scan'}
              variant="danger"
              onClick={doCancel}
              disabled={cancelScan.isPending}
            />
          ) : s.status === 'completed' ? (
            <motion.span
              className="inline-flex items-center gap-2"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1, transition: { duration: 0.25 } }}
            >
              <SuccessCheck />
              <span className="font-sans text-body font-medium" style={{ color: 'var(--success)' }}>
                completed
              </span>
              <LinkButton
                label={
                  <span className="inline-flex items-center gap-1.5">
                    <Download size={13} aria-hidden /> html
                  </span>
                }
                href={reportUrl(s.scan_id, 'html')}
                download
                size="sm"
              />
              <LinkButton
                label={
                  <span className="inline-flex items-center gap-1.5">
                    <Download size={13} aria-hidden /> json
                  </span>
                }
                href={reportUrl(s.scan_id, 'json')}
                download
                size="sm"
              />
            </motion.span>
          ) : null
        }
      />

      {s.error_message && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-card px-3 py-2.5 font-mono text-meta"
          style={{
            background: 'rgba(255, 77, 79, 0.10)',
            border: '1px solid var(--sev-critical)',
            color: 'var(--sev-critical)',
          }}
        >
          <TriangleAlert size={14} aria-hidden />
          failure: {s.error_message}
        </div>
      )}
      {cancelError && <ErrorLine error={{ message: cancelError }} />}

      <div className="grid gap-4 lg:grid-cols-2 items-start">
        {/* left: timeline + log */}
        <div className="space-y-4">
          <Panel title="progress" animateIn>
            <div className="px-4 pb-4">
              <HeaderKV scan={s} />
              <div className="mt-4">
                <div className="flex items-center justify-between text-muted text-meta mb-1.5 font-sans">
                  <span>progress</span>
                  <span className="font-mono">
                    <AnimatedNumber value={s.progress} />%
                  </span>
                </div>
                <div
                  className={
                    s.progress > 0 ? 'progress-track' : 'progress-track progress-indeterminate'
                  }
                  role="progressbar"
                  aria-valuenow={s.progress}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div className="progress-bar" style={{ width: `${s.progress}%` }} />
                </div>
              </div>

              {/* phase timeline */}
              {phases.length > 0 && (
                <ol className="m-0 mt-4 p-0 list-none space-y-0">
                  {phases.map((p, i) => {
                    const isCurrent = i === phases.length - 1 && running
                    return (
                      <li key={`${p.ts}-${i}`} className="flex items-center gap-2.5 py-1">
                        <span
                          className={isCurrent ? 'dot pulse-blue' : 'dot'}
                          style={
                            isCurrent
                              ? undefined
                              : { background: 'var(--success)' }
                          }
                          aria-hidden
                        />
                        <span className="font-mono text-meta">{p.phase}</span>
                        <span className="text-muted font-mono text-meta truncate hidden sm:inline">
                          {p.message}
                        </span>
                        <span className="ml-auto text-muted font-mono text-meta">{p.ts.slice(11, 19)}</span>
                      </li>
                    )
                  })}
                </ol>
              )}
            </div>
          </Panel>

          <Panel title="phases" animateIn>
            <div className="px-4 pb-4">
              <LogStream entries={s.logs ?? []} live={running} />
            </div>
          </Panel>
        </div>

        {/* right: live findings feed */}
        <Panel title={`findings (${findings.data?.total ?? s.findings_count})`} animateIn>
          <div className="px-4 pb-4">
            {/* animated severity counters */}
            <div className="flex flex-wrap gap-x-4 gap-y-1.5 mb-3 font-mono">
              {SEVERITIES.map((sev) => (
                <span key={sev} className="inline-flex items-center gap-1.5">
                  <SeverityPill severity={sev} />
                  <AnimatedNumber value={counts[sev]} className="text-body font-bold" />
                </span>
              ))}
            </div>

            {findings.isLoading && findList.length === 0 ? (
              <Skeleton lines={6} />
            ) : findings.isError ? (
              <ErrorLine error={findings.error} onRetry={() => findings.refetch()} />
            ) : findList.length === 0 ? (
              <p className="text-muted font-sans text-body m-0">
                {running
                  ? 'no findings yet — they slide in as each scanner finishes'
                  : 'no findings recorded'}
              </p>
            ) : (
              <div className="overflow-y-auto" style={{ maxHeight: 480 }}>
                <table className="ttable">
                  <tbody>
                    <AnimatePresence initial={false}>
                      {findList.map((f) => (
                        <FlashRow key={f.finding_id}>
                          <td className="w-1 whitespace-nowrap">
                            <SeverityPill severity={f.severity} />
                          </td>
                          <td className="break-words">
                            {f.title}
                            {f.affected_asset && (
                              <span className="text-muted font-mono text-meta block">
                                {f.affected_asset}
                                {f.port ? `:${f.port}` : ''}
                              </span>
                            )}
                          </td>
                          <td className="w-1 font-mono text-meta whitespace-nowrap">
                            {f.cve_id ?? ''}
                          </td>
                        </FlashRow>
                      ))}
                    </AnimatePresence>
                  </tbody>
                </table>
              </div>
            )}
            {findList.length > 0 && (
              <p className="text-muted font-sans text-meta mt-3 mb-0">
                full detail on the <Link className="tlink" to="/app/findings">findings</Link> page
              </p>
            )}
          </div>
        </Panel>
      </div>
    </div>
  )
}
