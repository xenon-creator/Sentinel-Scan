import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  Activity,
  Globe,
  Radar,
  ShieldAlert,
} from 'lucide-react'
import type { Scan, Severity } from '../api/types'
import { useCancelScan, useFindings, useScans, useStats, useZapStatus } from '../api/hooks'
import { fmtDateTime } from '../lib/time'
import { staggerContainer, staggerItem } from '../lib/motion'
import { KpiCard } from '../components/ui/KpiCard'
import Panel, { PageHeader } from '../components/ui/Panel'
import { SeverityPill, StatusPill } from '../components/ui/Badges'
import { ChartEmpty, EmptyState, ErrorLine, Skeleton } from '../components/ui/Feedback'
import { TextButton } from '../components/ui/Buttons'
import DataTable from '../components/ui/DataTable'
import QuickScanBar from '../components/QuickScanBar'

const SEVERITIES: Severity[] = ['critical', 'high', 'medium', 'low', 'info']
const SEV_COLORS: Record<Severity, string> = {
  critical: 'var(--sev-critical)',
  high: 'var(--sev-high)',
  medium: 'var(--sev-medium)',
  low: 'var(--sev-low)',
  info: 'var(--sev-info)',
}

function ScanActivityChart({ data }: { data: { date: string; count: number }[] }) {
  const total = data.reduce((acc, d) => acc + d.count, 0)
  if (total === 0) {
    return <ChartEmpty message="waiting for data — run a scan" />
  }
  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
        <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
        <XAxis
          dataKey="date"
          tick={{ fill: 'var(--muted)', fontSize: 10, fontFamily: 'var(--font-mono)' }}
          tickFormatter={(d: string) => d.slice(5)}
          axisLine={{ stroke: 'var(--border)' }}
          tickLine={false}
          interval={1}
        />
        <YAxis
          allowDecimals={false}
          tick={{ fill: 'var(--muted)', fontSize: 10, fontFamily: 'var(--font-mono)' }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip
          contentStyle={{
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border-strong)',
            borderRadius: 6,
            fontFamily: 'var(--font-mono)',
            fontSize: 12,
          }}
          labelStyle={{ color: 'var(--text)' }}
          itemStyle={{ color: 'var(--accent-hover)' }}
          cursor={{ fill: 'rgba(54,123,240,0.08)' }}
        />
        <Bar dataKey="count" fill="var(--accent)" radius={[2, 2, 0, 0]} maxBarSize={22} />
      </BarChart>
    </ResponsiveContainer>
  )
}

function SeverityDonut({ bySeverity }: { bySeverity: Record<Severity, number> }) {
  const data = SEVERITIES.map((s) => ({ name: s, value: bySeverity[s] ?? 0 })).filter(
    (d) => d.value > 0,
  )
  const total = data.reduce((a, d) => a + d.value, 0)
  if (total === 0) {
    return <ChartEmpty message="waiting for data — no findings yet" />
  }
  return (
    <div className="flex items-center gap-4 flex-wrap">
      <ResponsiveContainer width="45%" height={180} className="min-w-[160px]">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius="65%"
            outerRadius="95%"
            paddingAngle={3}
            strokeWidth={0}
          >
            {data.map((d) => (
              <Cell key={d.name} fill={SEV_COLORS[d.name]} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-strong)',
              borderRadius: 6,
              fontFamily: 'var(--font-mono)',
              fontSize: 12,
            }}
          />
        </PieChart>
      </ResponsiveContainer>
      <ul className="m-0 p-0 list-none space-y-1.5 flex-1 min-w-[140px]">
        {SEVERITIES.map((s) => (
          <li key={s} className="flex items-center gap-2 font-mono text-meta">
            <span className="dot" style={{ background: SEV_COLORS[s] }} aria-hidden />
            <span className="text-muted w-14">{s}</span>
            <span className="ml-auto" style={{ color: SEV_COLORS[s] }}>
              {bySeverity[s] ?? 0}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function RecentScansCard() {
  const { data, error, isError, isLoading, refetch } = useScans({ page: 1, limit: 6 })
  const cancelScan = useCancelScan()
  return (
    <Panel
      title="recent scans"
      actions={
        <Link to="/app/scans" className="tlink font-sans text-meta">
          view all
        </Link>
      }
      animateIn
    >
      <div className="px-4 pb-4">
        {isLoading ? (
          <Skeleton lines={5} />
        ) : isError ? (
          <ErrorLine error={error} onRetry={() => refetch()} />
        ) : !data || data.data.length === 0 ? (
          <EmptyState
            icon={Radar}
            message="No scans yet. Run your first scan."
            action={
              <Link to="/app/scan">
                <TextButton label="new scan" variant="primary" size="sm" />
              </Link>
            }
          />
        ) : (
          <ul className="m-0 p-0 list-none">
            {data.data.map((s: Scan) => (
              <li
                key={s.scan_id}
                className="flex items-center gap-3 py-2 border-b border-line last:border-b-0"
              >
                <Link to={`/app/scans/${s.scan_id}`} className="tlink font-mono text-meta truncate max-w-[40%]">
                  {s.target}
                </Link>
                {(s.status === 'running' || s.status === 'queued') && (
                  <span className="dot pulse-blue" aria-hidden title="scan in progress" />
                )}
                <span className="ml-auto">
                  <StatusPill status={s.status} />
                </span>
                <span className="text-muted font-mono text-meta hidden sm:inline">
                  {fmtDateTime(s.created_at).slice(11, 19)}
                </span>
                {(s.status === 'running' || s.status === 'queued') && (
                  <TextButton
                    size="sm"
                    variant="ghost"
                    label="stop"
                    onClick={() => cancelScan.mutate(s.scan_id)}
                    disabled={cancelScan.isPending}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Panel>
  )
}

function TopAssetsCard() {
  const stats = useStats()
  return (
    <Panel title="top risky assets" animateIn>
      <div className="px-4 pb-4">
        {stats.isLoading ? (
          <Skeleton lines={5} />
        ) : stats.isError ? (
          <ErrorLine error={stats.error} onRetry={() => stats.refetch()} />
        ) : !stats.data || stats.data.assets.top_risky.length === 0 ? (
          <EmptyState
            icon={Globe}
            message="No assets discovered yet. Assets appear after your first scan."
          />
        ) : (
          <ul className="m-0 p-0 list-none">
            {stats.data.assets.top_risky.map((a, i) => {
              const identifier = a.ip_address ?? a.hostname ?? 'unknown'
              const risk = a.risk_score ?? 0
              const max = Math.max(
                1,
                ...stats.data!.assets.top_risky.map((x) => x.risk_score ?? 0),
              )
              return (
                <li key={a.asset_id ?? identifier} className="py-2 border-b border-line last:border-b-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-meta text-muted">#{i + 1}</span>
                    <Link
                      to={a.asset_id ? `/app/assets/${a.asset_id}` : '/app/assets'}
                      className="tlink font-mono text-meta truncate"
                    >
                      {identifier}
                    </Link>
                    <span className="ml-auto font-mono text-meta" style={{ color: risk > 0 ? 'var(--sev-high)' : 'var(--muted)' }}>
                      risk {risk}
                    </span>
                  </div>
                  <div className="progress-track mt-1.5" aria-hidden>
                    <div className="progress-bar" style={{ width: `${(risk / max) * 100}%` }} />
                  </div>
                  <div className="text-meta text-muted mt-1 font-mono">
                    {a.vulnerability_count ?? 0} findings · last {fmtDateTime(a.last_scanned) || '-'}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </Panel>
  )
}

function SystemCard() {
  const zap = useZapStatus()
  const stats = useStats()
  const apiOk = !zap.isError
  const zapUp = zap.isSuccess && zap.data?.connected
  return (
    <Panel
      title="system"
      actions={
        <Link to="/app/system" className="tlink font-sans text-meta">
          details
        </Link>
      }
      animateIn
    >
      <div className="px-4 pb-4 pt-1 flex flex-col gap-2 font-mono text-meta">
        <div className="flex items-center justify-between">
          <span className="text-muted">api</span>
          <span className="dot pulse-green" aria-hidden />
          <span className="text-success">online</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-muted">mongo</span>
          <span className={stats.data ? 'text-success' : 'text-muted'}>
            {stats.data ? 'connected' : '--'}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-muted">zap</span>
          <span style={{ color: zapUp ? 'var(--success)' : 'var(--muted)' }}>
            {zapUp ? 'online' : apiOk ? 'offline' : 'offline'}
          </span>
        </div>
      </div>
    </Panel>
  )
}

function LatestFindingsCard() {
  const findings = useFindings({ page: 1, limit: 8 })
  const navigate = useNavigate()
  return (
    <Panel
      title="latest findings"
      actions={
        <Link to="/app/findings" className="tlink font-sans text-meta">
          view all
        </Link>
      }
      animateIn
    >
      <div className="px-4 pb-4">
        {findings.isLoading ? (
          <Skeleton lines={6} />
        ) : findings.isError ? (
          <ErrorLine error={findings.error} onRetry={() => findings.refetch()} />
        ) : !findings.data || findings.data.data.length === 0 ? (
          <EmptyState
            icon={ShieldAlert}
            message="No findings yet. Findings appear when scans complete."
          />
        ) : (
          <DataTable
            columns={[
              {
                key: 'severity',
                label: 'sev',
                render: (f) => <SeverityPill severity={f.severity} />,
              },
              { key: 'title', label: 'finding', render: (f) => <span className="break-words">{f.title}</span> },
              {
                key: 'asset',
                label: 'asset',
                render: (f) => <span className="font-mono break-all">{f.affected_asset}</span>,
              },
              {
                key: 'cve',
                label: 'cve',
                render: (f) => <span className="font-mono">{f.cve_id ?? '-'}</span>,
              },
            ]}
            rows={findings.data.data}
            rowKey={(f) => f.finding_id}
            onRowClick={() => navigate('/app/findings')}
          />
        )}
      </div>
    </Panel>
  )
}

export default function Overview() {
  const stats = useStats()
  const navigate = useNavigate()

  const sev = stats.data?.findings.by_severity
  const critHigh = (sev?.critical ?? 0) + (sev?.high ?? 0)
  const activity = useMemo(() => stats.data?.scan_activity ?? [], [stats.data])

  return (
    <motion.div variants={staggerContainer} initial="hidden" animate="show" className="space-y-5">
      <PageHeader
        title="Overview"
        subtitle="Live posture across scans, findings and assets — all values from the real API."
      />

      {/* quick-scan terminal bar */}
      <QuickScanBar onQueued={(id) => navigate(`/app/scans/${id}`)} />

      {/* KPI row */}
      <div className="grid gap-4 grid-cols-2 xl:grid-cols-4">
        {stats.isLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="panel p-4">
              <Skeleton lines={3} />
            </div>
          ))
        ) : stats.isError ? (
          <div className="col-span-full">
            <ErrorLine error={stats.error} onRetry={() => stats.refetch()} />
          </div>
        ) : (
          stats.data && (
            <>
              <KpiCard
                label="total scans"
                value={stats.data.scans.total}
                icon={Activity}
                note={
                  stats.data.scans.running > 0
                    ? `${stats.data.scans.running} running now`
                    : undefined
                }
              />
              <KpiCard
                label="open findings"
                value={stats.data.findings.open}
                icon={ShieldAlert}
                tint="var(--sev-medium)"
                note={`${stats.data.findings.total} total recorded`}
              />
              <KpiCard
                label="critical + high"
                value={critHigh}
                icon={ShieldAlert}
                tint="var(--sev-critical)"
                note={
                  (sev?.critical ?? 0) > 0 ? `${sev?.critical} critical` : 'none critical'
                }
              />
              <KpiCard
                label="assets monitored"
                value={stats.data.assets.monitored}
                icon={Globe}
                tint="var(--success)"
                note={`${stats.data.assets.total} known`}
              />
            </>
          )
        )}
      </div>

      {/* charts row */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="scan activity — last 14 days" animateIn>
          <div className="px-4 pb-4">
            {stats.isLoading ? (
              <Skeleton lines={4} />
            ) : stats.data ? (
              <ScanActivityChart data={activity} />
            ) : null}
          </div>
        </Panel>
        <Panel title="severity breakdown" animateIn>
          <div className="px-4 pb-4 pt-2">
            {stats.isLoading ? (
              <Skeleton lines={4} />
            ) : stats.data ? (
              <SeverityDonut bySeverity={stats.data.findings.by_severity} />
            ) : null}
          </div>
        </Panel>
      </div>

      {/* lists row */}
      <div className="grid gap-4 lg:grid-cols-2">
        <motion.div variants={staggerItem}>
          <RecentScansCard />
        </motion.div>
        <motion.div variants={staggerItem}>
          <TopAssetsCard />
        </motion.div>
      </div>

      {/* bottom row */}
      <div className="grid gap-4 lg:grid-cols-2">
        <LatestFindingsCard />
        <SystemCard />
      </div>
    </motion.div>
  )
}
