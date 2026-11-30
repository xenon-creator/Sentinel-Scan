import { Settings2, Wifi, WifiOff } from 'lucide-react'
import { useHealth, useIntegrations, usePlugins, useZapStatus } from '../api/hooks'
import { ErrorLine, Skeleton } from '../components/ui/Feedback'
import Panel, { PageHeader } from '../components/ui/Panel'
import { StatusDot } from '../components/ui/Badges'

function StatusRow({
  label,
  value,
  ok,
}: {
  label: string
  value: string
  ok: boolean
}) {
  return (
    <div className="flex items-center justify-between py-1.5 font-mono text-meta border-b border-line last:border-b-0">
      <span className="text-muted">{label}</span>
      <span style={{ color: ok ? 'var(--success)' : 'var(--muted)' }}>{value}</span>
    </div>
  )
}

export default function SystemPage() {
  const health = useHealth()
  const zap = useZapStatus()
  const plugins = usePlugins()
  const integrations = useIntegrations()

  return (
    <div className="space-y-5">
      <PageHeader
        title="System"
        subtitle="Live backend, scanner and threat-intel status — never reveals keys."
      />

      <div className="grid gap-4 lg:grid-cols-2 items-start">
        <Panel title="zap daemon" animateIn>
          <div className="px-4 pb-4 pt-2">
            {zap.isLoading ? (
              <Skeleton lines={3} />
            ) : zap.isError ? (
              <ErrorLine error={zap.error} onRetry={() => zap.refetch()} />
            ) : (
              <div className="space-y-1 font-mono text-meta">
                <div className="flex items-center justify-between py-1.5 border-b border-line">
                  <span className="text-muted">state</span>
                  <StatusDot state={zap.data?.connected ? 'online' : 'offline'} />
                </div>
                <StatusRow label="version" value={zap.data?.version ?? '-'} ok={!!zap.data?.version} />
                <StatusRow label="proxy" value={zap.data?.proxy_url ?? '-'} ok={!!zap.data?.connected} />
                <p className="text-muted m-0 pt-2 break-words">{zap.data?.message}</p>
              </div>
            )}
            {zap.isSuccess && !zap.data?.connected && (
              <p className="text-muted font-mono text-meta mt-3 mb-0">
                start it with: docker compose up -d zap
              </p>
            )}
          </div>
        </Panel>

        <Panel title="backend health" animateIn>
          <div className="px-4 pb-4 pt-2">
            {health.isLoading ? (
              <Skeleton lines={3} />
            ) : health.isError ? (
              <ErrorLine error={health.error} onRetry={() => health.refetch()} />
            ) : (
              <div className="font-mono text-meta">
                <div className="flex items-center justify-between py-1.5 border-b border-line">
                  <span className="text-muted">api</span>
                  <StatusDot
                    state={
                      health.data?.status === 'healthy' && health.data?.database === 'connected'
                        ? 'online'
                        : 'degraded'
                    }
                  />
                </div>
                <StatusRow
                  label="database"
                  value={health.data?.database ?? '-'}
                  ok={health.data?.database === 'connected'}
                />
                <StatusRow label="plugins loaded" value={String(health.data?.plugins ?? '-')} ok />
                <StatusRow label="latency" value={`${health.data?.latencyMs ?? '-'}ms`} ok />
              </div>
            )}
          </div>
        </Panel>

        <Panel title="scanners" animateIn>
          <div className="px-4 pb-4 pt-2">
            {plugins.isLoading ? (
              <Skeleton lines={3} />
            ) : plugins.isError ? (
              <ErrorLine error={plugins.error} onRetry={() => plugins.refetch()} />
            ) : (
              <ul className="m-0 p-0 list-none">
                {plugins.data?.map((p) => (
                  <li key={p.name} className="py-2 border-b border-line last:border-b-0">
                    <span className="font-mono text-meta text-accent-hover">{p.name}</span>
                    <span className="text-muted font-mono text-meta"> v{p.version}</span>
                    <span className="font-sans text-meta text-muted"> — {p.description}</span>
                    <div className="text-meta font-mono text-muted mt-0.5">
                      targets: {p.supported_targets.join(', ') || '-'} ·{' '}
                      {p.initialized ? 'initialized' : 'not initialized'}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Panel>

        <Panel title="threat intel providers" animateIn>
          <div className="px-4 pb-4 pt-2">
            {integrations.isLoading ? (
              <Skeleton lines={3} />
            ) : integrations.isError ? (
              <ErrorLine error={integrations.error} onRetry={() => integrations.refetch()} />
            ) : (
              <ul className="m-0 p-0 list-none">
                {Object.entries(integrations.data ?? {}).map(([name, info]) => (
                  <li key={name} className="flex items-center justify-between py-1.5 border-b border-line last:border-b-0 font-mono text-meta">
                    <span className="text-accent-hover">{name}</span>
                    <span className="inline-flex items-center gap-1.5" style={{ color: info.configured ? 'var(--success)' : 'var(--muted)' }}>
                      {info.configured ? <Wifi size={12} aria-hidden /> : <WifiOff size={12} aria-hidden />}
                      {info.configured ? 'configured' : 'not configured'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-muted font-sans text-meta mt-3 mb-0">
              providers are enabled with API keys in the backend .env — keys are never sent to
              or displayed in this UI.
            </p>
          </div>
        </Panel>
      </div>

      <p className="text-muted font-sans text-meta flex items-center gap-2">
        <Settings2 size={13} aria-hidden />
        status endpoints: /health · /api/v1/zap/status · /api/v1/plugins · /api/v1/system/integrations
      </p>
    </div>
  )
}
