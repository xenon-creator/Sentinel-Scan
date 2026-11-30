import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Download, Eye, FileJson, FileText, FolderSearch } from 'lucide-react'
import { ApiError, fetchReport, reportUrl } from '../api/client'
import type { Scan, Severity } from '../api/types'
import { useScans } from '../api/hooks'
import { EmptyState, ErrorLine, Skeleton } from '../components/ui/Feedback'
import Panel, { PageHeader } from '../components/ui/Panel'
import { LinkButton, TextButton } from '../components/ui/Buttons'
import Drawer from '../components/ui/Drawer'
import { elapsedSeconds, fmtDateTime, fmtDuration } from '../lib/time'

const SEV_ORDER: Severity[] = ['critical', 'high', 'medium', 'low', 'info']
const SEV_COLOR: Record<Severity, string> = {
  critical: 'var(--sev-critical)',
  high: 'var(--sev-high)',
  medium: 'var(--sev-medium)',
  low: 'var(--sev-low)',
  info: 'var(--sev-info)',
}

/** Mini severity bar from the scan's real severity_breakdown. */
function SeverityMiniBar({ breakdown }: { breakdown: Record<Severity, number> | null }) {
  if (!breakdown) return null
  const total = SEV_ORDER.reduce((a, s) => a + (breakdown[s] ?? 0), 0)
  if (total === 0) return <span className="text-muted font-mono text-meta">no findings</span>
  return (
    <div className="flex w-full h-1.5 rounded-full overflow-hidden" aria-hidden>
      {SEV_ORDER.map((s) => {
        const n = breakdown[s] ?? 0
        if (n === 0) return null
        return (
          <span
            key={s}
            style={{
              background: SEV_COLOR[s],
              width: `${(n / total) * 100}%`,
            }}
          />
        )
      })}
    </div>
  )
}

export default function ReportsPage() {
  const { data, error, isError, isLoading, refetch } = useScans({
    status: 'completed',
    page: 1,
    limit: 50,
  })
  const [preview, setPreview] = useState<{ scan: Scan; html: string } | null>(null)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [loadingPreview, setLoadingPreview] = useState<string | null>(null)

  const openPreview = async (scan: Scan) => {
    setPreviewError(null)
    setLoadingPreview(scan.scan_id)
    try {
      const html = await fetchReport(scan.scan_id, 'html')
      setPreview({ scan, html })
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : String(err)
      setPreviewError(`preview failed: ${msg}`)
    } finally {
      setLoadingPreview(null)
    }
  }

  const completed = data?.data ?? []

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports"
        subtitle={`${completed.length} completed scan${completed.length === 1 ? '' : 's'} with generated reports`}
      />

      <Panel title="downloads">
        <div className="px-4 pb-4 pt-2">
          {isLoading ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="panel p-4"><Skeleton lines={4} /></div>
              ))}
            </div>
          ) : isError ? (
            <ErrorLine error={error} onRetry={() => refetch()} />
          ) : completed.length === 0 ? (
            <EmptyState
              icon={FolderSearch}
              message="No completed scans yet. Reports are generated for completed scans only."
              action={
                <Link to="/app/scan">
                  <TextButton label="run a scan" variant="primary" size="sm" />
                </Link>
              }
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {completed.map((s, i) => (
                <motion.div
                  key={s.scan_id}
                  className="panel p-4 flex flex-col gap-2.5"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{
                    opacity: 1,
                    y: 0,
                    transition: { duration: 0.2, delay: Math.min(i * 0.04, 0.3), ease: 'easeOut' },
                  }}
                >
                  <div className="flex items-center gap-2">
                    <FileText size={14} className="text-muted" aria-hidden />
                    <Link className="tlink font-mono text-meta truncate" to={`/app/scans/${s.scan_id}`} title={s.target}>
                      {s.target}
                    </Link>
                  </div>
                  <SeverityMiniBar breakdown={s.severity_breakdown ?? null} />
                  <div className="font-mono text-meta text-muted">
                    {s.findings_count} findings · {fmtDuration(elapsedSeconds(s.started_at, s.completed_at))} ·{' '}
                    {fmtDateTime(s.completed_at).slice(0, 16)}
                  </div>
                  <div className="flex gap-2 mt-auto pt-1">
                    <LinkButton
                      label={
                        <span className="inline-flex items-center gap-1.5">
                          <Download size={12} aria-hidden /> html
                        </span>
                      }
                      href={reportUrl(s.scan_id, 'html')}
                      download
                      size="sm"
                    />
                    <LinkButton
                      label={
                        <span className="inline-flex items-center gap-1.5">
                          <FileJson size={12} aria-hidden /> json
                        </span>
                      }
                      href={reportUrl(s.scan_id, 'json')}
                      download
                      size="sm"
                    />
                    <TextButton
                      size="sm"
                      variant="ghost"
                      label={
                        <span className="inline-flex items-center gap-1.5">
                          <Eye size={12} aria-hidden /> preview
                        </span>
                      }
                      onClick={() => openPreview(s)}
                      disabled={loadingPreview !== null}
                    />
                  </div>
                </motion.div>
              ))}
            </div>
          )}
          {previewError && <ErrorLine error={{ message: previewError }} />}
        </div>
      </Panel>

      <Drawer
        open={preview !== null}
        onClose={() => setPreview(null)}
        title={preview ? `report — ${preview.scan.target}` : 'report preview'}
      >
        {preview && (
          <iframe
            title={`html report preview ${preview.scan.scan_id}`}
            sandbox=""
            srcDoc={preview.html}
            className="w-full border border-line rounded-card bg-white"
            style={{ height: 'calc(100vh - 140px)' }}
          />
        )}
      </Drawer>
    </div>
  )
}
