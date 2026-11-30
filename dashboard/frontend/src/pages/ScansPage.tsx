import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FolderSearch } from 'lucide-react'
import type { Scan } from '../api/types'
import { useScans } from '../api/hooks'
import DataTable from '../components/ui/DataTable'
import { EmptyState, ErrorLine, Skeleton } from '../components/ui/Feedback'
import Panel, { PageHeader } from '../components/ui/Panel'
import { PromptInput } from '../components/ui/Inputs'
import { StatusPill } from '../components/ui/Badges'
import { TextButton } from '../components/ui/Buttons'
import { elapsedSeconds, fmtDateTime, fmtDuration } from '../lib/time'

const STATUS_OPTIONS = [
  '',
  'queued',
  'running',
  'enriching',
  'completed',
  'failed',
  'cancelled',
]

export default function ScansPage() {
  const navigate = useNavigate()
  const [status, setStatus] = useState('')
  const [target, setTarget] = useState('')
  const [page, setPage] = useState(1)
  const limit = 25

  const { data, error, isError, isLoading, isFetching, refetch } = useScans({
    status: status || undefined,
    target: target.trim() || undefined,
    page,
    limit,
  })

  const totalPages = data?.pages ?? 0

  return (
    <div className="space-y-5">
      <PageHeader
        title="Scans"
        subtitle={data ? `${data.total} scans in history` : 'scan history'}
      />

      <Panel title="history">
        {/* toolbar */}
        <div className="flex flex-wrap items-center gap-2.5 px-4 pt-2 pb-3">
          <div className="flex flex-wrap gap-1.5">
            {STATUS_OPTIONS.map((s) => (
              <button
                key={s || 'all'}
                type="button"
                className={'chip' + (status === s ? ' active' : '')}
                onClick={() => {
                  setStatus(s)
                  setPage(1)
                }}
              >
                {s || 'all'}
              </button>
            ))}
          </div>
          <div className="ml-auto flex items-center gap-2">
            <PromptInput
              label="search"
              value={target}
              onChange={(e) => {
                setTarget(e.target.value)
                setPage(1)
              }}
              placeholder="target substring…"
              style={{ width: 220 }}
            />
          </div>
        </div>

        <div className="px-4 pb-4">
          {isLoading ? (
            <Skeleton lines={7} />
          ) : isError ? (
            <ErrorLine error={error} onRetry={() => refetch()} />
          ) : !data || data.data.length === 0 ? (
            <EmptyState
              icon={FolderSearch}
              message="No scans match. Run one from the new scan page."
              action={
                <TextButton
                  label="new scan"
                  variant="primary"
                  size="sm"
                  onClick={() => navigate('/app/scan')}
                />
              }
            />
          ) : (
            <>
              <DataTable<Scan>
                columns={[
                  {
                    key: 'target',
                    label: 'target',
                    render: (s) => <span className="break-all">{s.target}</span>,
                  },
                  {
                    key: 'scan_types',
                    label: 'scanners',
                    render: (s) => s.scan_types.join('+'),
                  },
                  { key: 'status', label: 'status', render: (s) => <StatusPill status={s.status} /> },
                  { key: 'progress', label: 'prog', render: (s) => `${s.progress}%` },
                  { key: 'findings', label: 'findings', render: (s) => String(s.findings_count) },
                  {
                    key: 'duration',
                    label: 'duration',
                    render: (s) => fmtDuration(elapsedSeconds(s.started_at, s.completed_at)),
                  },
                  { key: 'created', label: 'created', render: (s) => fmtDateTime(s.created_at) },
                ]}
                rows={data.data}
                rowKey={(s) => s.scan_id}
                onRowClick={(s) => navigate(`/app/scans/${s.scan_id}`)}
              />
              {totalPages > 1 && (
                <div className="flex items-center justify-between mt-3">
                  <TextButton
                    label="prev"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page <= 1 || isFetching}
                  />
                  <span className="text-muted font-mono text-meta">
                    page {page}/{totalPages}
                  </span>
                  <TextButton
                    label="next"
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={page >= totalPages || isFetching}
                  />
                </div>
              )}
            </>
          )}
        </div>
      </Panel>
    </div>
  )
}
