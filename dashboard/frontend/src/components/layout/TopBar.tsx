import { useEffect, useState } from 'react'
import { Command, Menu } from 'lucide-react'
import { useBackendOnline, useHealth } from '../../api/hooks'

interface TopBarProps {
  breadcrumb: string
  onOpenPalette: () => void
  onOpenMobileNav: () => void
}

/** Live clock, updating every second. */
function Clock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(t)
  }, [])
  const pad = (n: number) => String(n).padStart(2, '0')
  return (
    <span className="font-mono text-meta text-muted tabular-nums" aria-label="current time">
      {pad(now.getHours())}:{pad(now.getMinutes())}:{pad(now.getSeconds())}
    </span>
  )
}

/** Sticky top bar: prompt breadcrumb, palette trigger, clock, latency. */
export function TopBar({ breadcrumb, onOpenPalette, onOpenMobileNav }: TopBarProps) {
  const online = useBackendOnline()
  const health = useHealth()
  const latency = online ? (health.data?.latencyMs ?? null) : null

  return (
    <header
      className="sticky top-0 z-20 h-12 flex items-center gap-3 px-4 border-b border-line"
      style={{ background: 'rgba(10, 13, 19, 0.82)', backdropFilter: 'blur(8px)' }}
    >
      <button
        type="button"
        className="btn ghost sm lg:hidden"
        onClick={onOpenMobileNav}
        aria-label="open navigation"
      >
        <Menu size={16} aria-hidden />
      </button>

      {/* prompt-style breadcrumb */}
      <div className="min-w-0 flex items-center gap-1 font-mono text-meta truncate">
        <span className="text-muted">
          <span className="text-success">sentinel@scan</span>:~/
          <span className="text-text">{breadcrumb}</span>$
        </span>
        <span className="cursor ml-0.5" aria-hidden />
      </div>

      <div className="ml-auto flex items-center gap-4">
        <button
          type="button"
          onClick={onOpenPalette}
          className="btn sm font-sans"
          aria-label="open command palette"
          title="command palette (Ctrl+K)"
        >
          <Command size={12} aria-hidden />
          <span className="hidden sm:inline text-muted">palette</span>
          <kbd className="hidden sm:inline">Ctrl</kbd>
          <kbd className="hidden sm:inline">K</kbd>
        </button>
        <span className="hidden md:flex items-center gap-4">
          <Clock />
          <span className="font-mono text-meta text-muted tabular-nums" title="api latency from the live health check">
            {latency !== null ? `${latency}ms` : '--'}
          </span>
        </span>
      </div>
    </header>
  )
}

export default TopBar
