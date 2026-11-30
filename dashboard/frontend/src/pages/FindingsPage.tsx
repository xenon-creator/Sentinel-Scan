import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ShieldAlert } from 'lucide-react'
import type { Finding, FindingStatus, ProviderResult, Severity } from '../api/types'
import { useEnrichment, useFinding, useFindings, useUpdateFinding } from '../api/hooks'
import DataTable from '../components/ui/DataTable'
import { EmptyState, ErrorLine, Skeleton } from '../components/ui/Feedback'
import Panel, { PageHeader } from '../components/ui/Panel'
import { PromptInput, PromptSelect } from '../components/ui/Inputs'
import { SeverityPill } from '../components/ui/Badges'
import { TextButton } from '../components/ui/Buttons'
import Drawer from '../components/ui/Drawer'
import { fmtDateTime } from '../lib/time'

const SEVERITIES: (Severity | '')[] = ['', 'critical', 'high', 'medium', 'low', 'info']
const STATUSES: (FindingStatus | '')[] = [
  '',
  'open',
  'in_progress',
  'resolved',
  'false_positive',
  'accepted_risk',
]
const SCANNERS = ['', 'nmap', 'zap']
const SORTABLE: Record<string, string> = {
  severity: 'severity',
  discovered: 'discovered_at',
  cvss: 'cvss_score',
  risk: 'risk_score',
}

/** Provider block inside the drawer; hides absent data. */
function ProviderBlock({
  name,
  result,
}: {
  name: string
  result: ProviderResult | undefined
}) {
  if (!result) return null
  if (!result.success) {
    return (
      <div className="text-muted font-mono text-meta">
        {name}: unavailable ({String(result.error ?? 'no data')})
      </div>
    )
  }
  const fields: [string, unknown][] = Object.entries(result).filter(
    ([k, v]) =>
      !['source', 'success', 'raw', 'error'].includes(k) && v !== null && v !== undefined,
  )
  return (
    <div className="break-words">
      <div className="font-sans text-meta font-semibold text-muted uppercase tracking-wide mb-1">
        {name}
      </div>
      <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 font-mono text-meta">
        {fields.slice(0, 8).map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted">{k.replace(/_/g, ' ')}</dt>
            <dd className="m-0">{typeof v === 'object' ? '-' : String(v)}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

function FindingDrawerBody({
  findingId,
  online,
}: {
  findingId: string
  online: boolean
}) {
  const findingQuery = useFinding(findingId)
  const enrichment = useEnrichment(findingId)
  const updateFinding = useUpdateFinding()
  const [updateError, setUpdateError] = useState<string | null>(null)

  if (findingQuery.isLoading) return <Skeleton lines={6} />
  if (findingQuery.isError) {
    return <ErrorLine error={findingQuery.error} onRetry={() => findingQuery.refetch()} />
  }
  const finding: Finding | undefined = findingQuery.data
  if (!finding) return null

  const setStatus = async (status: FindingStatus) => {
    setUpdateError(null)
    try {
      await updateFinding.mutateAsync({ findingId: finding.finding_id, body: { status } })
    } catch (err) {
      setUpdateError(err instanceof Error ? err.message : String(err))
    }
  }

  const e = enrichment.data

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <SeverityPill severity={finding.severity} />
        <h3 className="m-0 text-body font-semibold break-words font-sans">{finding.title}</h3>
      </div>

      <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 font-mono text-meta">
        <dt className="text-muted">asset</dt>
        <dd className="m-0 break-all">
          {finding.affected_asset}
          {finding.port ? <span className="text-muted">:{finding.port}</span> : null}
        </dd>
        {finding.affected_component && (
          <>
            <dt className="text-muted">component</dt>
            <dd className="m-0 break-all">{finding.affected_component}</dd>
          </>
        )}
        {finding.cve_id && (
          <>
            <dt className="text-muted">cve</dt>
            <dd className="m-0">{finding.cve_id}</dd>
          </>
        )}
        {finding.cwe_id && (
          <>
            <dt className="text-muted">cwe</dt>
            <dd className="m-0">{finding.cwe_id}</dd>
          </>
        )}
        {finding.cvss_score != null && (
          <>
            <dt className="text-muted">cvss</dt>
            <dd className="m-0">
              {finding.cvss_score}
              {finding.cvss_vector ? <span className="text-muted"> ({finding.cvss_vector})</span> : null}
            </dd>
          </>
        )}
        {finding.risk_score != null && (
          <>
            <dt className="text-muted">risk</dt>
            <dd className="m-0">{finding.risk_score}</dd>
          </>
        )}
        <dt className="text-muted">status</dt>
        <dd className="m-0">{finding.status}</dd>
        <dt className="text-muted">first seen</dt>
        <dd className="m-0">{fmtDateTime(finding.discovered_at)}</dd>
        <dt className="text-muted">scan</dt>
        <dd className="m-0">
          <Link className="tlink" to={`/app/scans/${finding.scan_id}`}>
            {finding.scan_id.slice(0, 8)}
          </Link>
        </dd>
      </dl>

      <div>
        <div className="font-sans text-meta font-semibold text-muted uppercase tracking-wide mb-1">
          description
        </div>
        <p className="m-0 font-mono text-meta break-words whitespace-pre-wrap">
          {finding.description}
        </p>
      </div>

      {finding.remediation && (
        <div>
          <div className="font-sans text-meta font-semibold text-muted uppercase tracking-wide mb-1">
            remediation
          </div>
          <p className="m-0 font-mono text-meta break-words whitespace-pre-wrap">
            {finding.remediation}
          </p>
        </div>
      )}

      {finding.references && finding.references.length > 0 && (
        <div>
          <div className="font-sans text-meta font-semibold text-muted uppercase tracking-wide mb-1">
            references
          </div>
          <ul className="m-0 pl-4 font-mono text-meta">
            {finding.references.map((r) => (
              <li key={r} className="break-all">
                <a className="tlink" href={r} target="_blank" rel="noreferrer noopener">
                  {r}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <div className="font-sans text-meta font-semibold text-muted uppercase tracking-wide mb-1.5">
          threat intel
        </div>
        {enrichment.isLoading ? (
          <Skeleton lines={4} />
        ) : enrichment.isError ? (
          <ErrorLine error={enrichment.error} onRetry={() => enrichment.refetch()} />
        ) : e ? (
          <div className="space-y-2.5">
            <div className="text-muted font-mono text-meta">
              sources: {e.sources_queried?.length ? e.sources_queried.join(', ') : 'none'}
              {e.cache_hit != null && ` (cache ${e.cache_hit ? 'hit' : 'miss'})`}
            </div>
            {e.note && <div className="text-muted font-mono text-meta">{e.note}</div>}
            <ProviderBlock name="abuseipdb" result={e.abuseipdb} />
            <ProviderBlock name="virustotal" result={e.virustotal} />
            <ProviderBlock name="nvd" result={e.nvd} />
            <ProviderBlock name="osv" result={e.osv} />
          </div>
        ) : (
          <p className="text-muted font-mono text-meta m-0">no enrichment available</p>
        )}
      </div>

      <div>
        <div className="font-sans text-meta font-semibold text-muted uppercase tracking-wide mb-1.5">
          update status
        </div>
        <div className="flex flex-wrap gap-2">
          {STATUSES.filter(Boolean).map((st) => (
            <TextButton
              key={st}
              size="sm"
              label={st as string}
              onClick={() => setStatus(st as FindingStatus)}
              disabled={!online || updateFinding.isPending}
            />
          ))}
        </div>
        {updateError && <ErrorLine error={{ message: updateError }} />}
      </div>
    </div>
  )
}

export default function FindingsPage() {
  const [severity, setSeverity] = useState('')
  const [status, setStatus] = useState('')
  const [scanner, setScanner] = useState('')
  const [asset, setAsset] = useState('')
  const [sort, setSort] = useState<{ by: string; order: 'asc' | 'desc' }>({
    by: 'discovered',
    order: 'desc',
  })
  const [page, setPage] = useState(1)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const limit = 25

  const { data, error, isError, isLoading, isFetching, refetch } = useFindings({
    severity: severity || undefined,
    status: status || undefined,
    scanner: scanner || undefined,
    asset: asset.trim() || undefined,
    sort_by: SORTABLE[sort.by],
    order: sort.order,
    page,
    limit,
  })

  const totalPages = data?.pages ?? 0

  // severity filter chips with real counts from the unfiltered total is not
  // available server-side; chips show the current filtered total instead.
  const total = data?.total ?? 0

  return (
    <div className="space-y-5">
      <PageHeader title="Findings" subtitle={`${total} findings match the current filters`} />

      <Panel title="all findings">
        {/* toolbar: chips + filters */}
        <div className="flex flex-wrap items-center gap-2.5 px-4 pt-2 pb-3">
          <div className="flex flex-wrap gap-1.5">
            {SEVERITIES.map((s) => (
              <button
                key={s || 'all'}
                type="button"
                className={'chip' + (severity === s ? ' active' : '')}
                onClick={() => {
                  setSeverity(s)
                  setPage(1)
                }}
              >
                {s || 'all'}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 ml-auto">
            <PromptSelect label="status" value={status} onChange={(e) => { setStatus(e.target.value as FindingStatus); setPage(1) }} style={{ width: 160 }}>
              {STATUSES.map((s) => (
                <option key={s || 'all'} value={s}>{s || 'all'}</option>
              ))}
            </PromptSelect>
            <PromptSelect label="scanner" value={scanner} onChange={(e) => { setScanner(e.target.value); setPage(1) }} style={{ width: 140 }}>
              {SCANNERS.map((s) => (
                <option key={s || 'all'} value={s}>{s || 'all'}</option>
              ))}
            </PromptSelect>
            <PromptInput
              label="asset"
              value={asset}
              onChange={(e) => { setAsset(e.target.value); setPage(1) }}
              placeholder="exact ip/domain"
              style={{ width: 200 }}
            />
          </div>
        </div>

        <div className="px-4 pb-4">
          {isLoading ? (
            <Skeleton lines={8} />
          ) : isError ? (
            <ErrorLine error={error} onRetry={() => refetch()} />
          ) : !data || data.data.length === 0 ? (
            <EmptyState
              icon={ShieldAlert}
              message="No findings match. Findings appear when scans complete."
              action={
                <Link to="/app/scan">
                  <TextButton label="run a scan" variant="primary" size="sm" />
                </Link>
              }
            />
          ) : (
            <>
              <DataTable<Finding>
                columns={[
                  { key: 'severity', label: 'sev', sortable: true, render: (f) => <SeverityPill severity={f.severity} /> },
                  { key: 'title', label: 'finding', render: (f) => <span className="break-words">{f.title}</span> },
                  { key: 'asset', label: 'asset', render: (f) => <span className="font-mono break-all">{f.affected_asset}</span> },
                  {
                    key: 'scanner',
                    label: 'scan',
                    render: (f) => (
                      <span className="whitespace-nowrap">
                        {f.scanner_name ?? 'unknown'}
                        <Link className="tlink ml-1.5" to={`/app/scans/${f.scan_id}`} title={f.scan_id}>
                          #{f.scan_id.slice(0, 8)}
                        </Link>
                      </span>
                    ),
                  },
                  { key: 'cve', label: 'cve', render: (f) => f.cve_id ?? '-' },
                  { key: 'cvss', label: 'cvss', sortable: true, render: (f) => (f.cvss_score != null ? String(f.cvss_score) : '-') },
                  { key: 'status', label: 'status', render: (f) => f.status.replace('_', ' ') },
                  { key: 'discovered', label: 'first seen', sortable: true, render: (f) => fmtDateTime(f.discovered_at) },
                ]}
                rows={data.data}
                rowKey={(f) => f.finding_id}
                onRowClick={(f) => setSelectedId(f.finding_id)}
                sort={sort}
                onSort={(key) =>
                  setSort((s) =>
                    s.by === key
                      ? { by: key, order: s.order === 'asc' ? 'desc' : 'asc' }
                      : { by: key, order: 'desc' },
                  )
                }
              />
              {totalPages > 1 && (
                <div className="flex items-center justify-between mt-3">
                  <TextButton label="prev" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1 || isFetching} />
                  <span className="text-muted font-mono text-meta">page {page}/{totalPages}</span>
                  <TextButton label="next" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages || isFetching} />
                </div>
              )}
            </>
          )}
        </div>
      </Panel>

      <Drawer
        open={selectedId !== null}
        onClose={() => setSelectedId(null)}
        title={selectedId ? `finding ${selectedId.slice(0, 8)}` : 'finding'}
      >
        {selectedId && <FindingDrawerBody findingId={selectedId} online />}
      </Drawer>
    </div>
  )
}
