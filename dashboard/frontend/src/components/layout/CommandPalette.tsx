import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Command } from 'cmdk'
import {
  Activity,
  FileText,
  FolderSearch,
  Globe,
  LayoutDashboard,
  PlayCircle,
  Search,
  Settings2,
  Target,
} from 'lucide-react'
import { NAV_ENTRIES, SYSTEM_PATH } from '../../lib/nav'
import { useAssets, useFindings, useScans } from '../../api/hooks'
import { paletteTransition } from '../../lib/motion'

interface CommandPaletteProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/**
 * Ctrl/Cmd+K palette. Page jumps and actions are static; scans, findings
 * and assets are searched from the real API (server-side target search for
 * scans, client-side filter over real fetched lists for the rest).
 */
export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')

  // debounced the real-data searches
  const [debounced, setDebounced] = useState('')
  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(search.trim()), 200)
    return () => window.clearTimeout(t)
  }, [search])

  const scans = useScans(
    open && debounced ? { target: debounced, limit: 4 } : { limit: open ? 3 : 0 },
  )
  const findings = useFindings(open ? { limit: 50 } : { limit: 0 })
  const assets = useAssets(open ? { limit: 100 } : { limit: 0 })

  const filteredFindings = (findings.data?.data ?? [])
    .filter(
      (f) =>
        !debounced ||
        f.title.toLowerCase().includes(debounced.toLowerCase()) ||
        f.affected_asset.toLowerCase().includes(debounced.toLowerCase()),
    )
    .slice(0, 4)
  const filteredAssets = (assets.data?.data ?? [])
    .filter((a) => {
      const id = (a.ip_address ?? a.hostname ?? '').toLowerCase()
      return debounced && id.includes(debounced.toLowerCase())
    })
    .slice(0, 4)

  const go = (path: string) => {
    onOpenChange(false)
    navigate(path)
  }

  return (
    <AnimatePresence>
      {open && (
        <div className="palette-overlay" onClick={() => onOpenChange(false)}>
          <motion.div
            className="cmdk-root"
            onClick={(e) => e.stopPropagation()}
            initial={paletteTransition.initial}
            animate={paletteTransition.animate}
            exit={paletteTransition.exit}
          >
            <Command label="command palette" loop>
              <div className="flex items-center gap-2 px-3.5" style={{ borderBottom: '1px solid var(--border)' }}>
                <Search size={14} className="text-muted" aria-hidden />
                <Command.Input
                  className="cmdk-input !border-b-0"
                  placeholder="search pages, scans, findings, assets…"
                  value={search}
                  onValueChange={setSearch}
                  aria-label="command palette search"
                />
                <kbd>Esc</kbd>
              </div>
              <Command.List style={{ maxHeight: 380, overflowY: 'auto', padding: '6px 0 8px' }}>
                <Command.Empty className="text-muted font-mono text-meta px-4 py-3">
                  no matches for “{search}”
                </Command.Empty>

                <Command.Group heading="actions">
                  <Command.Item
                    className="cmdk-item"
                    onSelect={() => go('/app/scan')}
                    value="action run new scan"
                  >
                    <PlayCircle size={14} style={{ color: 'var(--success)' }} aria-hidden />
                    run new scan
                  </Command.Item>
                </Command.Group>

                <Command.Separator className="cmdk-separator" />

                <Command.Group heading="pages">
                  {NAV_ENTRIES.map((e) => {
                    const Icon = e.icon
                    return (
                      <Command.Item
                        key={e.path}
                        className="cmdk-item"
                        onSelect={() => go(e.path)}
                        value={`page ${e.label}`}
                      >
                        <Icon size={14} aria-hidden />
                        {e.label}
                        <kbd className="ml-auto">{e.key}</kbd>
                      </Command.Item>
                    )
                  })}
                  <Command.Item
                    className="cmdk-item"
                    onSelect={() => go(SYSTEM_PATH)}
                    value="page system zap status"
                  >
                    <Settings2 size={14} aria-hidden />
                    system
                  </Command.Item>
                </Command.Group>

                {scans.data && scans.data.data.length > 0 && (
                  <>
                    <Command.Separator className="cmdk-separator" />
                    <Command.Group heading="scans">
                      {scans.data.data.map((s) => (
                        <Command.Item
                          key={s.scan_id}
                          className="cmdk-item"
                          onSelect={() => go(`/app/scans/${s.scan_id}`)}
                          value={`scan ${s.target} ${s.scan_id}`}
                        >
                          <FolderSearch size={14} aria-hidden />
                          <span className="font-mono">{s.target}</span>
                          <span className="text-meta text-muted ml-auto">{s.status}</span>
                        </Command.Item>
                      ))}
                    </Command.Group>
                  </>
                )}

                {filteredFindings.length > 0 && (
                  <>
                    <Command.Separator className="cmdk-separator" />
                    <Command.Group heading="findings">
                      {filteredFindings.map((f) => (
                        <Command.Item
                          key={f.finding_id}
                          className="cmdk-item"
                          onSelect={() => go('/app/findings')}
                          value={`finding ${f.title} ${f.affected_asset}`}
                        >
                          <Activity size={14} aria-hidden />
                          <span className="truncate">{f.title}</span>
                          <span className="text-meta text-muted ml-auto font-mono">{f.severity}</span>
                        </Command.Item>
                      ))}
                    </Command.Group>
                  </>
                )}

                {filteredAssets.length > 0 && (
                  <>
                    <Command.Separator className="cmdk-separator" />
                    <Command.Group heading="assets">
                      {filteredAssets.map((a) => {
                        const id = a.ip_address ?? a.hostname ?? a.asset_id
                        return (
                          <Command.Item
                            key={a.asset_id}
                            className="cmdk-item"
                            onSelect={() => go(`/app/assets/${a.asset_id}`)}
                            value={`asset ${id}`}
                          >
                            <Target size={14} aria-hidden />
                            <span className="font-mono">{id}</span>
                            <span className="text-meta text-muted ml-auto">
                              {a.vulnerability_count} findings
                            </span>
                          </Command.Item>
                        )
                      })}
                    </Command.Group>
                  </>
                )}
              </Command.List>
              <div
                className="flex items-center gap-3 px-4 py-2 border-t border-line text-meta text-muted"
              >
                <span className="inline-flex items-center gap-1">
                  <kbd>↑</kbd>
                  <kbd>↓</kbd> navigate
                </span>
                <span className="inline-flex items-center gap-1">
                  <kbd>↵</kbd> open
                </span>
                <span className="ml-auto inline-flex items-center gap-1">
                  <LayoutDashboard size={11} aria-hidden /> data from the live api
                </span>
                <span className="inline-flex items-center gap-1">
                  <FileText size={11} aria-hidden />
                  <Globe size={11} aria-hidden />
                </span>
              </div>
            </Command>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}

export default CommandPalette
