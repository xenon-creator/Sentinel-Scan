import { useHealth, useZapStatus } from '../api/hooks'

interface TopBarProps {
  pageName: string
}

/** Shell-prompt top bar: sentinel@scan:~$ <page> ▊ + live api/zap status. */
export default function TopBar({ pageName }: TopBarProps) {
  const health = useHealth()
  const zap = useZapStatus()

  const apiOnline = health.isSuccess && health.data?.database === 'connected'
  const apiState = health.isError ? 'offline' : apiOnline ? 'online' : 'connecting'
  const zapOnline = zap.isSuccess && zap.data?.connected === true
  const zapState = zap.isError ? 'offline' : zapOnline ? 'online' : 'offline'

  return (
    <header className="border-b border-border bg-surface px-3 py-1.5 flex items-center justify-between gap-4 sticky top-0 z-20">
      <div className="min-w-0 flex items-center gap-1">
        <span className="text-muted whitespace-nowrap">
          <span className="text-ok">sentinel@scan</span>:~$
        </span>
        <span className="text-text truncate">{pageName}</span>
        <span className="cursor" aria-hidden />
      </div>
      <div className="flex items-center gap-4 text-[0.786rem] whitespace-nowrap">
        <span
          className={apiState === 'offline' ? 'text-crit' : apiState === 'online' ? 'text-ok' : 'text-muted'}
        >
          api: {apiState}
        </span>
        <span className={zapState === 'online' ? 'text-ok' : 'text-muted'}>zap: {zapState}</span>
      </div>
    </header>
  )
}
