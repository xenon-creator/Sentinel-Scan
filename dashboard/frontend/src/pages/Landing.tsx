import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ArrowRight,
  FileOutput,
  PlugZap,
  ScanSearch,
  ShieldCheck,
  Terminal,
} from 'lucide-react'

/** Inline GitHub mark (lucide no longer ships brand icons). */
function Github({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" aria-hidden>
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
    </svg>
  )
}

const GITHUB_URL = 'https://github.com/xenon-creator/Sentinel-Scan'

/** Looping typewriter for the hero terminal — commands only, never results. */
const COMMAND_LINES = [
  '$ sentinel@scan:~$ python sentinel_cli.py --zap-status',
  'zap daemon 2.14 at 127.0.0.1:8080 — reachable',
  '$ sentinel@scan:~$ python sentinel_cli.py --target http://scanme.nmap.org --scan zap --intensity quick',
  'authorization confirmed — starting quick scan (spider + passive)',
]

function useTypewriter(lines: string[]) {
  const [text, setText] = useState<string[]>(lines.map(() => ''))
  const [lineIdx, setLineIdx] = useState(0)
  const [charIdx, setCharIdx] = useState(0)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const id = window.setTimeout(() => setText(lines), 0)
      return () => window.clearTimeout(id)
    }
    if (lineIdx >= lines.length) {
      // loop complete — pause, then restart
      const restart = window.setTimeout(() => {
        setText(lines.map(() => ''))
        setLineIdx(0)
        setCharIdx(0)
      }, 5000)
      return () => window.clearTimeout(restart)
    }
    const current = lines[lineIdx]
    if (charIdx < current.length) {
      const t = window.setTimeout(() => {
        setText((prev) => {
          const next = [...prev]
          next[lineIdx] = current.slice(0, charIdx + 1)
          return next
        })
        setCharIdx((c) => c + 1)
      }, 24 + (charIdx % 4) * 9)
      return () => window.clearTimeout(t)
    }
    // line complete — short pause, next line
    const t = window.setTimeout(() => {
      setLineIdx((l) => l + 1)
      setCharIdx(0)
    }, 500)
    return () => window.clearTimeout(t)
  }, [charIdx, lineIdx, lines])

  return { text, done: lineIdx >= lines.length }
}

function TerminalCard() {
  const lines = useMemo(() => COMMAND_LINES, [])
  const { text, done } = useTypewriter(lines)
  return (
    <div className="panel overflow-hidden" style={{ background: 'var(--bg)' }}>
      <div
        className="flex items-center gap-1.5 px-3 py-2 border-b border-line"
        aria-hidden
      >
        <span className="w-2.5 h-2.5 rounded-full" style={{ background: 'var(--sev-critical)', opacity: 0.7 }} />
        <span className="w-2.5 h-2.5 rounded-full" style={{ background: 'var(--sev-medium)', opacity: 0.7 }} />
        <span className="w-2.5 h-2.5 rounded-full" style={{ background: 'var(--success)', opacity: 0.7 }} />
        <span className="ml-2 font-mono text-meta text-muted">sentinel-scan — cli</span>
      </div>
      <div className="p-4 font-mono text-meta space-y-1.5" style={{ minHeight: 128 }}>
        {text.map((l, i) => (
          <div
            key={i}
            className="whitespace-pre-wrap break-words"
            style={{ color: l.startsWith('$') ? 'var(--accent-hover)' : 'var(--muted)' }}
          >
            {l}
          </div>
        ))}
        {!done && <span className="cursor" aria-hidden />}
      </div>
    </div>
  )
}

const FEATURES = [
  {
    icon: ScanSearch,
    title: 'Multi-scanner plugins',
    body: 'Nmap network scanning and OWASP ZAP web scanning behind one plugin system — quick or full intensity, orchestrated by Celery workers.',
  },
  {
    icon: PlugZap,
    title: 'Threat intel enrichment',
    body: 'Every finding is enriched automatically with NVD (CVSS), VirusTotal, AbuseIPDB and OSV, in parallel.',
  },
  {
    icon: FileOutput,
    title: 'HTML & JSON reports',
    body: 'Generate printable dark-themed HTML reports or structured JSON for SIEMs and CI/CD pipelines.',
  },
  {
    icon: Terminal,
    title: 'API-first & CLI',
    body: 'FastAPI at /api/v1 with JWT auth, webhooks, pagination — plus a standalone Python CLI for the terminal-native.',
  },
]

const STEPS = [
  { n: '01', title: 'Paste a target', body: 'IP, CIDR, domain or URL — the dashboard detects the type and suggests a scanner.' },
  { n: '02', title: 'Authorize', body: 'Explicit confirmation required; external targets demand typing the hostname.' },
  { n: '03', title: 'Scan & watch', body: 'Live phases, logs and findings stream in as the workers run.' },
  { n: '04', title: 'Act', body: 'Enriched findings, risk-scored assets and exportable reports.' },
]

const STACK_NODES = ['FastAPI', 'MongoDB', 'Redis + Celery', 'OWASP ZAP', 'Nmap']

export default function Landing() {
  return (
    <div className="min-h-screen">
      {/* nav */}
      <header className="border-b border-line sticky top-0 z-20" style={{ background: 'rgba(10,13,19,0.8)', backdropFilter: 'blur(8px)' }}>
        <div className="landing-section h-12 flex items-center justify-between">
          <span className="font-sans font-bold tracking-[0.18em] text-body">
            SENTINEL<span style={{ color: 'var(--accent-hover)' }}>-SCAN</span>
          </span>
          <div className="flex items-center gap-2">
            <a
              className="btn sm"
              href={GITHUB_URL}
              target="_blank"
              rel="noreferrer noopener"
              aria-label="GitHub repository"
            >
              <Github size={13} aria-hidden />
              <span className="hidden sm:inline">github</span>
            </a>
            <Link to="/app" className="btn primary sm">
              open dashboard
              <ArrowRight size={13} aria-hidden />
            </Link>
          </div>
        </div>
      </header>

      {/* hero */}
      <main>
      <section className="landing-section pt-14 pb-16">
        <div className="grid lg:grid-cols-2 gap-10 items-center">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.25, ease: 'easeOut' } }}
          >
            <h1
              className="m-0 font-sans"
              style={{ fontSize: 40, lineHeight: 1.15, fontWeight: 650, letterSpacing: '-0.01em' }}
            >
              Unified vulnerability scanning and{' '}
              <span style={{ color: 'var(--accent-hover)' }}>threat intelligence</span>
            </h1>
            <p className="text-body text-muted mt-4 mb-0 max-w-[46ch]">
              Sentinel-Scan orchestrates Nmap and OWASP ZAP, enriches every finding
              with global threat feeds, and turns raw scanner noise into ranked,
              reportable risk.
            </p>
            <div className="flex flex-wrap gap-3 mt-7">
              <Link to="/app" className="btn primary">
                Open dashboard
                <ArrowRight size={14} aria-hidden />
              </Link>
              <a className="btn" href={GITHUB_URL} target="_blank" rel="noreferrer noopener">
                <Github size={14} aria-hidden />
                View on GitHub
              </a>
            </div>
            <p className="font-mono text-meta text-muted mt-6 mb-0 flex items-center gap-2">
              <ShieldCheck size={13} style={{ color: 'var(--success)' }} aria-hidden />
              authorization checks built in — scan only what you own
            </p>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.25, delay: 0.08, ease: 'easeOut' } }}
          >
            <TerminalCard />
          </motion.div>
        </div>
      </section>

      {/* features */}
      </main>
      <section className="landing-section py-12 border-t border-line" aria-label="features">
        <h2 className="text-page-title font-sans m-0 pt-6">What is inside</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 pt-10">
          {FEATURES.map((f, i) => {
            const Icon = f.icon
            return (
              <motion.div
                key={f.title}
                className="panel p-4"
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0, transition: { duration: 0.2, delay: i * 0.05, ease: 'easeOut' } }}
                viewport={{ once: true, margin: '-60px' }}
              >
                <Icon size={18} style={{ color: 'var(--accent-hover)' }} aria-hidden />
                <h3 className="text-section-title m-0 mt-3">{f.title}</h3>
                <p className="text-meta text-muted m-0 mt-2">{f.body}</p>
              </motion.div>
            )
          })}
        </div>
      </section>

      {/* how it works */}
      <section className="landing-section py-16 border-t border-line">
        <h2 className="text-page-title font-sans m-0 pt-6">How it works</h2>
        <div className="relative grid gap-6 md:grid-cols-4 mt-8">
          {/* animated connector */}
          <motion.span
            aria-hidden
            className="hidden md:block absolute top-[15px] left-[10%] right-[10%] h-px origin-left"
            style={{ background: 'var(--border-strong)' }}
            initial={{ scaleX: 0 }}
            whileInView={{ scaleX: 1, transition: { duration: 0.8, ease: 'easeOut' } }}
            viewport={{ once: true }}
          />
          {STEPS.map((s, i) => (
            <motion.div
              key={s.n}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0, transition: { duration: 0.2, delay: i * 0.08, ease: 'easeOut' } }}
              viewport={{ once: true }}
            >
              <span
                className="inline-flex items-center justify-center w-8 h-8 rounded-full font-mono text-meta font-bold relative z-10"
                style={{
                  background: 'var(--surface)',
                  border: '1px solid var(--accent)',
                  color: 'var(--accent-hover)',
                }}
              >
                {s.n}
              </span>
              <h3 className="text-section-title m-0 mt-3">{s.title}</h3>
              <p className="text-meta text-muted m-0 mt-1.5">{s.body}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* architecture strip */}
      <section className="landing-section py-12 border-t border-line">
        <div className="flex flex-wrap items-center justify-center gap-3 py-8">
          {STACK_NODES.map((n, i) => (
            <span key={n} className="inline-flex items-center gap-3">
              {i > 0 && (
                <span aria-hidden className="font-mono text-muted hidden sm:inline">
                  ↔
                </span>
              )}
              <span
                className="font-mono text-meta px-3 py-1.5 rounded-btn"
                style={{ background: 'var(--surface)', border: '1px solid var(--border-strong)' }}
              >
                {n}
              </span>
            </span>
          ))}
        </div>
        <p className="text-meta text-muted text-center m-0 font-sans">
          decoupled microservices — the dashboard talks only to the API, workers do the heavy lifting
        </p>
      </section>

      {/* footer */}
      <footer className="border-t border-line py-6">
        <div className="landing-section flex flex-wrap items-center justify-between gap-3">
          <span className="font-mono text-meta text-muted">
            MIT licensed ·{' '}
            <a className="tlink" href={GITHUB_URL} target="_blank" rel="noreferrer noopener">
              github.com/xenon-creator/Sentinel-Scan
            </a>
          </span>
          <span className="font-sans text-meta text-muted max-w-[60ch]">
            ⚠ disclaimer: only scan targets you have explicit written authorization to test.
            Full-intensity scans send real attack payloads.
          </span>
        </div>
      </footer>
    </div>
  )
}
