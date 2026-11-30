import { NavLink, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import { PanelLeftClose, PanelLeftOpen, ShieldCheck, Settings2 } from 'lucide-react'
import { NAV_ENTRIES, SYSTEM_PATH } from '../../lib/nav'
import { useBackendOnline, useHealth, useIntegrations, useZapStatus } from '../../api/hooks'
import { StatusDot } from '../ui/Badges'
import { clearToken } from '../../api/client'
import { LogOut } from 'lucide-react'

interface SidebarProps {
  collapsed: boolean
  onToggleCollapsed: () => void
  mobileOpen: boolean
  onCloseMobile: () => void
}

function NavList({
  collapsed,
  onNavigate,
}: {
  collapsed: boolean
  onNavigate?: () => void
}) {
  const location = useLocation()
  const items = NAV_ENTRIES
  return (
    <nav aria-label="primary">
      <ul className="m-0 p-0 list-none flex flex-col gap-0.5 px-2">
        {items.map((e) => {
          const active =
            e.path === '/app' ? location.pathname === '/app' : location.pathname.startsWith(e.path)
          const Icon = e.icon
          return (
            <li key={e.path} className="relative">
              {active && (
                <motion.span
                  layoutId="nav-active"
                  className="absolute left-0 top-0 bottom-0 w-[2px] rounded-full"
                  style={{ background: 'var(--accent)' }}
                  transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                  aria-hidden
                />
              )}
              <NavLink
                to={e.path}
                end={e.path === '/app'}
                onClick={onNavigate}
                aria-current={active ? 'page' : undefined}
                className={() =>
                  `relative flex items-center gap-2.5 rounded-btn px-2.5 py-1.5 font-sans text-body font-medium transition-colors duration-150 ` +
                  (active
                    ? 'text-text'
                    : 'text-muted hover:text-text hover:bg-[rgba(54,123,240,0.08)]')
                }
                style={active ? { background: 'var(--accent-glow)' } : undefined}
                title={collapsed ? e.label : undefined}
              >
                <Icon size={16} style={{ color: active ? 'var(--accent-hover)' : 'inherit' }} aria-hidden />
                {!collapsed && (
                  <>
                    <span className="flex-1 truncate">{e.label}</span>
                    <kbd aria-hidden>{e.key}</kbd>
                  </>
                )}
              </NavLink>
            </li>
          )
        })}
        <li className="relative">
          {location.pathname === SYSTEM_PATH && (
            <motion.span
              layoutId="nav-active"
              className="absolute left-0 top-0 bottom-0 w-[2px] rounded-full"
              style={{ background: 'var(--accent)' }}
              transition={{ type: 'spring', stiffness: 400, damping: 32 }}
              aria-hidden
            />
          )}
          <NavLink
            to={SYSTEM_PATH}
            onClick={onNavigate}
            aria-current={location.pathname === SYSTEM_PATH ? 'page' : undefined}
            className={() =>
              `relative flex items-center gap-2.5 rounded-btn px-2.5 py-1.5 font-sans text-body font-medium transition-colors duration-150 ` +
              (location.pathname === SYSTEM_PATH
                ? 'text-text'
                : 'text-muted hover:text-text hover:bg-[rgba(54,123,240,0.08)]')
            }
            style={location.pathname === SYSTEM_PATH ? { background: 'var(--accent-glow)' } : undefined}
            title={collapsed ? 'system' : undefined}
          >
            <Settings2
              size={16}
              style={{ color: location.pathname === SYSTEM_PATH ? 'var(--accent-hover)' : 'inherit' }}
              aria-hidden
            />
            {!collapsed && <span className="flex-1 truncate">system</span>}
          </NavLink>
        </li>
      </ul>
    </nav>
  )
}

/** Live status dots: API, ZAP, threat-intel providers. */
function StatusBlock({ collapsed }: { collapsed: boolean }) {
  const online = useBackendOnline()
  const health = useHealth()
  const zap = useZapStatus()
  const integrations = useIntegrations()

  const providersConfigured = integrations.data
    ? Object.values(integrations.data).filter((p) => p.configured).length
    : null
  const providersTotal = integrations.data ? Object.keys(integrations.data).length : null

  const zapState = zap.isSuccess && zap.data?.connected ? 'online' : 'offline'

  if (collapsed) {
    return (
      <div className="px-4 pb-3 flex flex-col gap-2" title={`api ${online ? 'online' : 'offline'} · zap ${zapState}`}>
        <span className={online ? 'dot pulse-green' : 'dot'} style={online ? undefined : { background: 'var(--sev-critical)' }} />
        <span className="dot" style={{ background: zapState === 'online' ? 'var(--success)' : 'var(--muted)' }} />
        {providersConfigured !== null && (
          <span className="font-mono text-meta text-muted">{providersConfigured}/{providersTotal}</span>
        )}
      </div>
    )
  }
  return (
    <div className="px-4 pb-3 pt-2 border-t border-line flex flex-col gap-2 font-sans text-meta">
      <div className="flex items-center justify-between">
        <StatusDot state={online ? 'online' : 'offline'} />
        <span className="text-muted font-mono">{health.data?.latencyMs ?? '-'}ms</span>
      </div>
      <div className="flex items-center justify-between">
        <StatusDot state={zapState === 'online' ? 'online' : 'offline'} />
        <span className="text-muted font-mono">zap</span>
      </div>
      {providersConfigured !== null && (
        <div className="flex items-center justify-between">
          <span className="text-muted">
            intel {providersConfigured}/{providersTotal}
          </span>
          <span
            className="dot"
            style={{
              background: providersConfigured === providersTotal ? 'var(--success)' : 'var(--sev-medium)',
            }}
            aria-label={`${providersConfigured} of ${providersTotal} providers configured`}
          />
        </div>
      )}
    </div>
  )
}

/** Collapsible left sidebar: logo, nav with icons + keycaps, live status. */
export function Sidebar({ collapsed, onToggleCollapsed, mobileOpen, onCloseMobile }: SidebarProps) {
  return (
    <>
      {/* mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden
        />
      )}
      <aside
        className={
          `fixed lg:sticky top-0 left-0 z-40 h-screen flex flex-col border-r border-line transition-all duration-200 ` +
          (collapsed ? 'w-[56px]' : 'w-[210px]') +
          (mobileOpen ? ' translate-x-0' : ' -translate-x-full lg:translate-x-0')
        }
        style={{ background: 'var(--bg-elevated)' }}
        aria-label="sidebar"
      >
        {/* logo */}
        <div className="flex items-center gap-2.5 px-4 h-12 shrink-0 border-b border-line">
          <ShieldCheck size={18} style={{ color: 'var(--accent-hover)' }} aria-hidden />
          {!collapsed && (
            <span className="font-sans font-bold tracking-[0.18em] text-body select-none">
              SENTINEL
            </span>
          )}
        </div>

        <div className="flex-1 overflow-y-auto py-3">
          <NavList collapsed={collapsed} onNavigate={onCloseMobile} />
        </div>

        <div className="shrink-0">
          <StatusBlock collapsed={collapsed} />
          <div className="px-2 pb-3 flex items-center justify-between">
            <button
              type="button"
              className="btn ghost sm"
              onClick={onToggleCollapsed}
              aria-label={collapsed ? 'expand sidebar' : 'collapse sidebar'}
              title={collapsed ? 'expand sidebar' : 'collapse sidebar'}
            >
              {collapsed ? <PanelLeftOpen size={14} aria-hidden /> : <PanelLeftClose size={14} aria-hidden />}
              {!collapsed && <span className="text-meta">collapse</span>}
            </button>
            {!collapsed && (
              <button
                type="button"
                className="btn ghost sm"
                onClick={() => {
                  clearToken()
                  window.location.reload()
                }}
                aria-label="log out"
              >
                <LogOut size={14} aria-hidden />
              </button>
            )}
          </div>
        </div>
      </aside>
    </>
  )
}

export default Sidebar
