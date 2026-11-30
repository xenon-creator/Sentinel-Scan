import { useMemo, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import {
  ArrowRight,
  CheckCircle2,
  Database,
  Globe,
  ListTree,
  Radar,
  ScanSearch,
  ShieldAlert,
  Sparkles,
  XCircle,
} from 'lucide-react'
import type { ScanType } from '../api/types'
import { classifyTarget } from '../lib/target'
import { fmtDateTime } from '../lib/time'
import { useCreateScan, useScans } from '../api/hooks'
import Panel, { PageHeader } from '../components/ui/Panel'
import { PromptInput, PromptSelect } from '../components/ui/Inputs'
import { TextButton } from '../components/ui/Buttons'
import { TypeBadge } from '../components/ui/Badges'
import { ErrorLine, Skeleton } from '../components/ui/Feedback'
import Stepper from '../components/ui/Stepper'

type ScannerChoice = 'nmap' | 'zap' | 'all'

const SCANNER_SCAN_TYPES: Record<ScannerChoice, ScanType[]> = {
  nmap: ['network'],
  zap: ['web'],
  all: ['network', 'web'],
}

/** "What will happen" stepper — animates on scanner change. */
function WhatWillHappen({ scanner, intensity }: { scanner: ScannerChoice; intensity: 'quick' | 'full' }) {
  const nmapSteps = [
    { label: 'host discovery', detail: 'determine which targets are up', icon: Radar },
    { label: 'port scan', detail: 'probes ports 1-1000 for open services', icon: ScanSearch },
    { label: 'service detection', detail: 'fingerprint protocol + product version', icon: ListTree },
    { label: 'severity rating', detail: 'classify each open port by risk', icon: ShieldAlert },
  ]
  const zapSteps = [
    { label: 'validation', detail: 'load the target through the ZAP proxy', icon: CheckCircle2 },
    { label: 'spider', detail: 'crawl the site to discover endpoints', icon: Globe },
    { label: 'passive scan', detail: 'analyze responses without attacking', icon: ScanSearch },
    ...(intensity === 'full'
      ? [{ label: 'active scan', detail: 'sends real attack payloads — dangerous', icon: XCircle }]
      : [{ label: 'active scan (skipped)', detail: 'quick mode — passive analysis only', icon: XCircle }]),
  ]
  const steps =
    scanner === 'nmap'
      ? nmapSteps
      : scanner === 'zap'
        ? zapSteps
        : [...nmapSteps, ...zapSteps.filter((s) => s.label !== 'active scan (skipped)'), ...(intensity === 'full' ? [{ label: 'active scan', detail: 'zap active attack phase', icon: XCircle }] : [])]

  return (
    <div>
      <Stepper steps={steps} activeKey={`${scanner}-${intensity}`} />
      <div className="mt-4 pt-3 border-t border-line">
        <div className="flex items-center gap-2 font-sans text-meta text-muted mb-1.5">
          <Database size={13} aria-hidden />
          threat intel enrichment after the scan
        </div>
        <div className="flex flex-wrap gap-1.5 font-mono text-meta">
          {['NVD', 'VirusTotal', 'AbuseIPDB', 'OSV'].map((s) => (
            <span
              key={s}
              className="px-2 py-0.5 rounded-btn"
              style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)' }}
            >
              {s}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

function RecentScans() {
  const { data, error, isError, isLoading, refetch } = useScans({ page: 1, limit: 5 })
  return (
    <Panel title="recent scans" animateIn>
      <div className="px-4 pb-4">
        {isLoading ? (
          <Skeleton lines={4} />
        ) : isError ? (
          <ErrorLine error={error} onRetry={() => refetch()} />
        ) : data && data.data.length > 0 ? (
          <ul className="m-0 p-0 list-none">
            {data.data.map((s) => (
              <li key={s.scan_id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 border-b border-line last:border-b-0">
                <Link className="tlink font-mono text-meta" to={`/app/scans/${s.scan_id}`}>
                  {s.target}
                </Link>
                <span className="text-muted font-mono text-meta">[{s.scan_types.join('+')}]</span>
                <span className="ml-auto font-mono text-meta text-muted">
                  {fmtDateTime(s.created_at).slice(0, 16)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted font-sans text-body m-0">no scans yet — your first one lands here.</p>
        )}
      </div>
    </Panel>
  )
}

export default function ScanPage() {
  const navigate = useNavigate()
  const [target, setTarget] = useState('')
  const [touched, setTouched] = useState(false)
  const [scanner, setScanner] = useState<ScannerChoice>('nmap')
  const [intensity, setIntensity] = useState<'quick' | 'full'>('quick')
  const [authorized, setAuthorized] = useState(false)
  const [confirmText, setConfirmText] = useState('')
  const [submitError, setSubmitError] = useState<string | null>(null)

  const createScan = useCreateScan()
  const info = useMemo(() => classifyTarget(target), [target])
  const showValidation = touched && target.trim() !== '' && !info.valid
  const intensityRelevant = scanner === 'zap' || scanner === 'all'

  const runDisabled =
    !info.valid ||
    !authorized ||
    (info.valid && info.external && confirmText !== info.host) ||
    createScan.isPending

  const runScan = async () => {
    if (!info.valid) return
    setSubmitError(null)
    try {
      const scan = await createScan.mutateAsync({
        target: target.trim(),
        scan_types: SCANNER_SCAN_TYPES[scanner],
        options: {
          scan_intensity: intensityRelevant ? intensity : 'full',
          port_range: '1-1000',
          scan_speed: 'normal',
        },
        tags: [`scanner:${scanner}`, `kind:${info.kind}`],
      })
      navigate(`/app/scans/${scan.scan_id}`)
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : String(err))
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader title="New scan" subtitle="Configure a real scan — the stepper on the right shows exactly what will happen." />

      <div className="grid gap-4 lg:grid-cols-5">
        {/* form — 60% */}
        <div className="lg:col-span-3 space-y-4">
          <Panel title="target">
            <div className="px-4 pb-4 space-y-3">
              <PromptInput
                label="target"
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                onBlur={() => setTouched(true)}
                placeholder="paste IP, domain or website URL here"
                disabled={createScan.isPending}
                spellCheck={false}
                aria-invalid={showValidation}
                error={showValidation ? info.error : undefined}
                hint={
                  info.valid ? (
                    <span className="inline-flex items-center gap-2 flex-wrap">
                      detected: <TypeBadge kind={info.kind ?? ''} />
                      <span className="text-muted">
                        scanner: <span className="text-accent-hover">{info.scanner}</span>
                        {info.external && <span className="text-high"> (external target)</span>}
                      </span>
                    </span>
                  ) : undefined
                }
              />

              <div className="grid gap-3 sm:grid-cols-2">
                <PromptSelect
                  label="scanner"
                  value={scanner}
                  onChange={(e) => {
                    setScanner(e.target.value as ScannerChoice)
                    setConfirmText('')
                  }}
                  disabled={createScan.isPending}
                >
                  <option value="nmap">nmap (network ports + services)</option>
                  <option value="zap">zap (web application)</option>
                  <option value="all">all (nmap + zap)</option>
                </PromptSelect>
                {intensityRelevant && (
                  <PromptSelect
                    label="intensity"
                    value={intensity}
                    onChange={(e) => setIntensity(e.target.value as 'quick' | 'full')}
                    disabled={createScan.isPending}
                  >
                    <option value="quick">quick (spider + passive)</option>
                    <option value="full">full (active attacks)</option>
                  </PromptSelect>
                )}
              </div>

              <label className="flex items-start gap-2 cursor-pointer select-none font-sans text-body">
                <input
                  type="checkbox"
                  checked={authorized}
                  onChange={(e) => setAuthorized(e.target.checked)}
                  className="mt-1 accent-[var(--accent)]"
                />
                <span>I have explicit written authorization to scan this target.</span>
              </label>

              {info.valid && info.external && authorized && (
                <div>
                  <PromptInput
                    label={`type "${info.host}" to confirm`}
                    value={confirmText}
                    onChange={(e) => setConfirmText(e.target.value)}
                    placeholder={info.host}
                    disabled={createScan.isPending}
                    spellCheck={false}
                  />
                </div>
              )}

              {intensityRelevant && intensity === 'full' && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-card px-3 py-2.5 font-sans text-meta"
                  style={{
                    background: 'rgba(255, 77, 79, 0.10)',
                    border: '1px solid var(--sev-critical)',
                    color: 'var(--sev-critical)',
                  }}
                >
                  <ShieldAlert size={14} className="mt-0.5 shrink-0" aria-hidden />
                  <span>
                    danger: full runs ACTIVE attacks and sends real payloads to the target.
                    Only run this against systems you are authorized to attack.
                  </span>
                </div>
              )}

              {submitError && <ErrorLine error={{ message: submitError }} />}

              <div className="flex gap-2 pt-1 items-center">
                <TextButton
                  label={
                    <span className="inline-flex items-center gap-1.5">
                      run scan
                      <ArrowRight size={13} aria-hidden />
                    </span>
                  }
                  variant="primary"
                  onClick={runScan}
                  disabled={runDisabled}
                />
                {!info.valid && (
                  <span className="text-muted font-sans text-meta">
                    paste a target to enable the run button
                  </span>
                )}
              </div>
            </div>
          </Panel>
        </div>

        {/* what will happen — 40% */}
        <div className="lg:col-span-2 space-y-4">
          <Panel title="what will happen" animateIn>
            <div className="px-4 pb-4 pt-1">
              <WhatWillHappen scanner={scanner} intensity={intensityRelevant ? intensity : 'quick'} />
            </div>
          </Panel>
          <div className="font-mono text-meta text-muted flex items-center gap-2">
            <Sparkles size={12} aria-hidden />
            the stepper updates live with your scanner and intensity choice
          </div>
        </div>
      </div>

      <RecentScans />
    </div>
  )
}
