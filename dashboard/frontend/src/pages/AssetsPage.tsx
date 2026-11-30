import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Globe } from 'lucide-react'
import type { Asset } from '../api/types'
import { useAssets } from '../api/hooks'
import DataTable from '../components/ui/DataTable'
import { EmptyState, ErrorLine, Skeleton } from '../components/ui/Feedback'
import Panel, { PageHeader } from '../components/ui/Panel'
import { TextButton } from '../components/ui/Buttons'
import { fmtDateTime } from '../lib/time'

export default function AssetsPage() {
  const navigate = useNavigate()
  const [page, setPage] = useState(1)
  const limit = 25
  const { data, error, isError, isLoading, isFetching, refetch } = useAssets({ page, limit })

  const totalPages = data?.pages ?? 0

  return (
    <div className="space-y-5">
      <PageHeader
        title="Assets"
        subtitle={data ? `${data.total} known assets` : 'assets discovered by scans'}
      />

      <Panel title="monitored assets">
        <div className="px-4 pb-4 pt-2">
          {isLoading ? (
            <Skeleton lines={7} />
          ) : isError ? (
            <ErrorLine error={error} onRetry={() => refetch()} />
          ) : !data || data.data.length === 0 ? (
            <EmptyState
              icon={Globe}
              message="No assets yet. Assets are created automatically when a scan produces findings."
              action={
                <TextButton
                  label="run a scan"
                  variant="primary"
                  size="sm"
                  onClick={() => navigate('/app/scan')}
                />
              }
            />
          ) : (
            <>
              <DataTable<Asset>
                columns={[
                  {
                    key: 'identifier',
                    label: 'identifier',
                    render: (a) => (
                      <span className="font-mono break-all">{a.ip_address ?? a.hostname ?? a.asset_id}</span>
                    ),
                  },
                  {
                    key: 'type',
                    label: 'type',
                    render: (a) => (a.ip_address ? 'ip' : 'domain'),
                  },
                  {
                    key: 'risk',
                    label: 'risk',
                    render: (a) =>
                      a.risk_score != null ? (
                        <span style={{ color: a.risk_score > 0 ? 'var(--sev-high)' : 'var(--muted)' }}>
                          {a.risk_score}
                        </span>
                      ) : (
                        <span className="text-muted">-</span>
                      ),
                  },
                  { key: 'findings', label: 'findings', render: (a) => String(a.vulnerability_count) },
                  { key: 'last_scanned', label: 'last scanned', render: (a) => fmtDateTime(a.last_scanned) },
                ]}
                rows={data.data}
                rowKey={(a) => a.asset_id}
                onRowClick={(a) => navigate(`/app/assets/${a.asset_id}`)}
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
    </div>
  )
}
