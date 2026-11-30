import { useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Globe, History } from 'lucide-react'
import { useAssets, useFindings } from '../api/hooks'
import type { Finding } from '../api/types'
import { EmptyState, ErrorLine, Skeleton } from '../components/ui/Feedback'
import Panel, { PageHeader } from '../components/ui/Panel'
import { SeverityPill } from '../components/ui/Badges'
import { fmtDateTime } from '../lib/time'

/** Animated semicircular risk gauge (0-10 scale). */
function RiskGauge({ score }: { score: number | null }) {
  const max = 10
  const clamped = Math.max(0, Math.min(max, score ?? 0))
  const r = 52
  const circumference = Math.PI * r // semicircle
  const progress = clamped / max
  const color =
    clamped >= 7
      ? 'var(--sev-critical)'
      : clamped >= 4
        ? 'var(--sev-high)'
        : clamped > 0
          ? 'var(--sev-medium)'
          : 'var(--sev-info)'
  return (
    <div className="flex flex-col items-center">
      <svg width="150" height="88" viewBox="0 0 120 68" aria-label={`risk score ${clamped} of 10`}>
        <path
          d={`M 8 60 A ${r} ${r} 0 0 1 112 60`}
          fill="none"
          stroke="var(--border-strong)"
          strokeWidth={8}
          strokeLinecap="round"
        />
        <motion.path
          d={`M 8 60 A ${r} ${r} 0 0 1 112 60`}
          fill="none"
          stroke={color}
          strokeWidth={8}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: circumference * (1 - progress) }}
          transition={{ duration: 0.7, ease: 'easeOut' }}
        />
        <text
          x="60"
          y="52"
          textAnchor="middle"
          fill="var(--text)"
          fontSize="18"
          fontFamily="var(--font-mono)"
          fontWeight="700"
        >
          {score ?? '-'}
        </text>
        <text x="60" y="64" textAnchor="middle" fill="var(--muted)" fontSize="7" fontFamily="var(--font-mono)">
          risk / 10
        </text>
      </svg>
    </div>
  )
}

export default function AssetDetailPage() {
  const { assetId = '' } = useParams()

  const allAssets = useAssets({ page: 1, limit: 200 })
  const asset = allAssets.data?.data.find((a) => a.asset_id === assetId)
  const identifier = asset?.ip_address ?? asset?.hostname ?? ''

  const findings = useFindings(identifier ? { asset: identifier, page: 1, limit: 200 } : { limit: 0 })

  // scan history timeline derived from real findings grouped per scan
  const timeline = useMemo(() => {
    const byScan = new Map<string, Finding[]>()
    for (const f of findings.data?.data ?? []) {
      const list = byScan.get(f.scan_id) ?? []
      list.push(f)
      byScan.set(f.scan_id, list)
    }
    return Array.from(byScan.entries())
      .map(([scanId, fs]) => ({
        scanId,
        count: fs.length,
        firstDate: fs.reduce(
          (min, f) => (f.discovered_at < min ? f.discovered_at : min),
          fs[0]?.discovered_at ?? '',
        ),
        topSeverity: fs.slice().sort((a, b) => b.severity.localeCompare(a.severity))[0]?.severity,
      }))
      .sort((a, b) => b.firstDate.localeCompare(a.firstDate))
  }, [findings.data])

  if (allAssets.isLoading) return <Skeleton lines={8} className="max-w-3xl" />
  if (allAssets.isError) {
    return <ErrorLine error={allAssets.error} onRetry={() => allAssets.refetch()} />
  }
  if (!asset) {
    return (
      <EmptyState icon={Globe} message="Asset not found. It may have been re-scanned and replaced." />
    )
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={identifier || asset.asset_id}
        subtitle={`${asset.asset_type.replace('_', ' ')} · ${asset.vulnerability_count} findings · last scanned ${fmtDateTime(asset.last_scanned)}`}
        actions={<Link to="/app/assets" className="btn sm">back to assets</Link>}
      />

      <div className="grid gap-4 lg:grid-cols-2 items-start">
        <Panel title="risk score" animateIn>
          <div className="px-4 pb-4 flex flex-col items-center">
            <RiskGauge score={asset.risk_score ?? null} />
            <dl className="m-0 mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 font-mono text-meta w-full">
              <dt className="text-muted">criticality</dt>
              <dd className="m-0">{asset.criticality}</dd>
              <dt className="text-muted">first seen</dt>
              <dd className="m-0">{fmtDateTime(asset.created_at)}</dd>
              <dt className="text-muted">open findings</dt>
              <dd className="m-0">{asset.vulnerability_count}</dd>
            </dl>
          </div>
        </Panel>

        <Panel title="scan history" animateIn>
          <div className="px-4 pb-4 pt-2">
            {findings.isLoading ? (
              <Skeleton lines={5} />
            ) : timeline.length === 0 ? (
              <div className="text-muted font-sans text-body py-3">
                no scan history recorded for this asset
              </div>
            ) : (
              <ol className="m-0 p-0 list-none">
                {timeline.map((t, i) => (
                  <li key={t.scanId} className="flex gap-3 relative pb-4 last:pb-0">
                    {i < timeline.length - 1 && (
                      <span
                        aria-hidden
                        className="absolute left-[5px] top-4 bottom-0 w-px"
                        style={{ background: 'var(--border-strong)' }}
                      />
                    )}
                    <span
                      className="dot mt-1.5 shrink-0"
                      style={{
                        background:
                          t.topSeverity === 'critical' || t.topSeverity === 'high'
                            ? 'var(--sev-high)'
                            : 'var(--accent)',
                      }}
                      aria-hidden
                    />
                    <div className="min-w-0">
                      <Link className="tlink font-mono text-meta" to={`/app/scans/${t.scanId}`}>
                        scan {t.scanId.slice(0, 8)}
                      </Link>
                      <span className="text-muted font-mono text-meta ml-2">
                        {t.count} finding{t.count === 1 ? '' : 's'} ·{' '}
                        {fmtDateTime(t.firstDate).slice(0, 16)}
                      </span>
                      {t.topSeverity && (
                        <span className="ml-2">
                          <SeverityPill severity={t.topSeverity} />
                        </span>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </Panel>
      </div>

      <Panel
        title={`findings on this asset (${findings.data?.total ?? 0})`}
        actions={<History size={14} className="text-muted" aria-hidden />}
        animateIn
      >
        <div className="px-4 pb-4">
          {findings.isLoading ? (
            <Skeleton lines={5} />
          ) : findings.isError ? (
            <ErrorLine error={findings.error} onRetry={() => findings.refetch()} />
          ) : (findings.data?.data.length ?? 0) === 0 ? (
            <EmptyState icon={Globe} message="No findings recorded for this asset." />
          ) : (
            <ul className="m-0 p-0 list-none">
              {findings.data?.data.slice(0, 25).map((f) => (
                <li key={f.finding_id} className="flex items-center gap-3 py-2 border-b border-line last:border-b-0">
                  <SeverityPill severity={f.severity} />
                  <span className="break-words font-mono text-meta">{f.title}</span>
                  <Link className="tlink font-mono text-meta ml-auto whitespace-nowrap" to={`/app/scans/${f.scan_id}`}>
                    #{f.scan_id.slice(0, 8)}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Panel>
    </div>
  )
}
