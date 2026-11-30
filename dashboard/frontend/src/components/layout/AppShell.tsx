import { useCallback, useEffect, useMemo, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import OfflineBanner from '../ui/OfflineBanner'
import Sidebar from './Sidebar'
import TopBar from './TopBar'
import CommandPalette from './CommandPalette'
import { useBackendOnline } from '../../api/hooks'
import { pageTransition } from '../../lib/motion'

// breadcrumb segment per route (shown inside the shell prompt)
const BREADCRUMBS: Record<string, string> = {
  '/app': 'overview',
  '/app/scan': 'new-scan',
  '/app/scans': 'scans',
  '/app/findings': 'findings',
  '/app/assets': 'assets',
  '/app/reports': 'reports',
  '/app/system': 'system',
}

/** Keyboard shortcuts 1-6 switch pages; ignored while typing in a field. */
function useNumberShortcuts(onNavigate: (path: string) => void) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const typing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return
      const idx = Number(e.key) - 1
      if (idx >= 0 && idx < 6) {
        e.preventDefault()
        onNavigate(NAV[idx])
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onNavigate])
}

const NAV = [
  '/app',
  '/app/scan',
  '/app/scans',
  '/app/findings',
  '/app/assets',
  '/app/reports',
]

/** Dashboard shell: sidebar + top bar + palette + routed content. */
export function AppShell() {
  const location = useLocation()
  const navigate = useNavigate()
  const online = useBackendOnline()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)

  useNumberShortcuts(
    useCallback((path: string) => navigate(path), [navigate]),
  )

  // Ctrl/Cmd+K opens the palette
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  const breadcrumb = useMemo(() => {
    if (location.pathname.startsWith('/app/scans/')) return 'scans/live'
    if (location.pathname.startsWith('/app/assets/')) return 'assets/detail'
    return BREADCRUMBS[location.pathname] ?? 'dashboard'
  }, [location.pathname])

  return (
    <div className="min-h-screen flex">
      <Sidebar
        collapsed={collapsed}
        onToggleCollapsed={() => setCollapsed((v) => !v)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          breadcrumb={breadcrumb}
          onOpenPalette={() => setPaletteOpen(true)}
          onOpenMobileNav={() => setMobileOpen(true)}
        />
        <OfflineBanner online={online} />
        <main
          className="flex-1 min-w-0 px-6 py-6 lg:px-8"
          style={{ maxWidth: 1440, width: '100%', margin: '0 auto' }}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={pageTransition.initial}
              animate={pageTransition.animate}
              exit={pageTransition.exit}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </div>
  )
}

export default AppShell
