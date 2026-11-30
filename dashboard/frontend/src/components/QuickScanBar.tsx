import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown, ShieldAlert } from 'lucide-react'
import { useCreateScan } from '../api/hooks'
import type { ScanType } from '../api/types'
import { classifyTarget } from '../lib/target'
import { TextButton } from './ui/Buttons'
import { TypeBadge } from './ui/Badges'
import { ErrorLine } from './ui/Feedback'

interface QuickScanBarProps {
  onQueued: (scanId: string) => void
}

/**
 * Terminal-style quick-scan bar pinned at the top of the Overview page.
 * Focus reveals an expanding panel with the full v1 authorization rules:
 * required checkbox + typed confirmation for external targets.
 */
export default function QuickScanBar({ onQueued }: QuickScanBarProps) {
  const [target, setTarget] = useState('')
  const [focused, setFocused] = useState(false)
  const [authorized, setAuthorized] = useState(false)
  const [confirmText, setConfirmText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const createScan = useCreateScan()

  const info = useMemo(() => classifyTarget(target), [target])
  const expanded = focused || target.trim() !== ''
  const needsConfirm = info.valid && info.external
  const canRun = info.valid && authorized && (!needsConfirm || confirmText === info.host) && !createScan.isPending

  const run = async () => {
    if (!info.valid) {
      setError(info.error ?? 'invalid target')
      return
    }
    setError(null)
    try {
      // quick-scan defaults: auto-detected scanner mapping, quick intensity
      const scanTypes: ScanType[] = info.scanner === 'zap' ? ['web'] : ['network']
      const scan = await createScan.mutateAsync({
        target: target.trim(),
        scan_types: scanTypes,
        options: { scan_intensity: 'quick', port_range: '1-1000', scan_speed: 'normal' },
        tags: [`scanner:${info.scanner}`, `kind:${info.kind}`, 'quick-scan'],
      })
      setTarget('')
      setAuthorized(false)
      setConfirmText('')
      onQueued(scan.scan_id)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  return (
    <div className="panel px-4 py-3">
      <div className="flex items-center gap-3">
        <span className="font-mono text-meta text-muted whitespace-nowrap hidden sm:inline">
          <span className="text-success">$</span> scan &gt;
        </span>
        <input
          className="tinput font-mono"
          placeholder="paste IP, domain or website URL here"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && canRun) void run()
          }}
          spellCheck={false}
          aria-label="quick scan target"
        />
        {info.valid && <TypeBadge kind={info.kind ?? ''} />}
        <TextButton
          label={createScan.isPending ? 'queuing…' : 'Run'}
          variant="primary"
          onClick={run}
          disabled={!canRun}
        />
        <button
          type="button"
          className="btn ghost sm"
          aria-expanded={expanded}
          aria-label="toggle scan options"
          onClick={() => setFocused((v) => !v)}
        >
          <ChevronDown
            size={14}
            aria-hidden
            style={{ transform: expanded ? 'rotate(180deg)' : undefined, transition: 'transform 150ms ease' }}
          />
        </button>
      </div>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1, transition: { duration: 0.2, ease: 'easeOut' } }}
            exit={{ height: 0, opacity: 0, transition: { duration: 0.15, ease: 'easeIn' } }}
            className="overflow-hidden"
          >
            <div className="pt-3 mt-1 border-t border-line space-y-2.5">
              <div className="font-mono text-meta text-muted">
                {info.valid ? (
                  <>
                    detected: <TypeBadge kind={info.kind ?? ''} /> scanner:{' '}
                    <span className="text-accent-hover">{info.scanner}</span>
                    {info.external && <span className="text-high"> (external target)</span>}
                  </>
                ) : (
                  (target && info.error) || 'waiting for a target…'
                )}
              </div>

              <label className="flex items-start gap-2 cursor-pointer select-none font-sans text-meta">
                <input
                  type="checkbox"
                  checked={authorized}
                  onChange={(e) => setAuthorized(e.target.checked)}
                  className="mt-0.5 accent-[var(--accent)]"
                />
                <span>I have explicit written authorization to scan this target.</span>
              </label>

              {needsConfirm && authorized && (
                <div>
                  <div className="input-shell max-w-sm">
                    <span className="text-muted font-mono text-meta whitespace-nowrap">
                      <span className="text-crit">type</span> &quot;{info.host}&quot; <span className="text-crit">to confirm &gt;</span>
                    </span>
                    <input
                      className="tinput"
                      value={confirmText}
                      onChange={(e) => setConfirmText(e.target.value)}
                      placeholder={info.host}
                      spellCheck={false}
                      aria-label="confirm external target"
                    />
                  </div>
                  <p className="text-meta text-muted mt-1 font-sans flex items-start gap-1.5">
                    <ShieldAlert size={13} className="mt-0.5 shrink-0" aria-hidden />
                    external targets are scanned with real requests — typing the host confirms
                    you own or are authorized to test it.
                  </p>
                </div>
              )}

              {error && <ErrorLine error={{ message: error }} />}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
