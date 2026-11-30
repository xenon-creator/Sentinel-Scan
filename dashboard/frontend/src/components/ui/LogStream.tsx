import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import type { ScanLogEntry } from '../../api/types'
import { TextButton } from './Buttons'

interface LogStreamProps {
  entries: ScanLogEntry[]
  /** Rendered while the source is still live (polling). */
  live?: boolean
}

type Level = 'info' | 'ok' | 'error'

function levelOf(entry: ScanLogEntry): Level {
  const m = entry.message.toLowerCase()
  if (m.includes('failed') || m.includes('error') || m.includes('raised')) return 'error'
  if (
    m.includes('completed') ||
    m.includes('finished') ||
    m.includes('success')
  ) {
    return 'ok'
  }
  return 'info'
}

const LEVEL_COLOR: Record<Level, string> = {
  info: 'var(--text)',
  ok: 'var(--success)',
  error: 'var(--sev-critical)',
}

/** Terminal log with colorized levels, auto-scroll, pause toggle, copy. */
export function LogStream({ entries, live }: LogStreamProps) {
  const boxRef = useRef<HTMLDivElement>(null)
  const [paused, setPaused] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (paused || !boxRef.current) return
    boxRef.current.scrollTop = boxRef.current.scrollHeight
  }, [entries, paused])

  const copy = async () => {
    const text = entries
      .map((e) => `${e.ts} [${e.phase ?? '-'}] ${e.message}`)
      .join('\n')
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      // clipboard unavailable — non-fatal
    }
  }

  const body = useMemo(
    () =>
      entries.map((e, i) => {
        const level = levelOf(e)
        return (
          <li key={`${e.ts}-${i}`} className="whitespace-pre-wrap break-words">
            <span className="text-muted">{e.ts}</span>{' '}
            <span style={{ color: 'var(--accent-hover)' }}>[{e.phase ?? '-'}]</span>{' '}
            <span style={{ color: LEVEL_COLOR[level] }}>{e.message}</span>
          </li>
        )
      }),
    [entries],
  )

  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-meta text-muted font-sans font-medium uppercase tracking-wide">
          output {entries.length > 0 && `(${entries.length})`}
        </span>
        <span className="flex gap-2">
          <TextButton
            size="sm"
            variant="ghost"
            label={
              copied ? (
                <span className="inline-flex items-center gap-1">
                  <Check size={12} aria-hidden /> copied
                </span>
              ) : (
                <span className="inline-flex items-center gap-1">
                  <Copy size={12} aria-hidden /> copy
                </span>
              )
            }
            onClick={copy}
            disabled={entries.length === 0}
          />
          <TextButton
            size="sm"
            label={paused ? 'resume scroll' : 'pause scroll'}
            onClick={() => setPaused((p) => !p)}
            aria-pressed={paused}
          />
        </span>
      </div>
      <div
        ref={boxRef}
        className="border border-line rounded-card max-h-80 overflow-y-auto p-3 font-mono text-[0.857rem]"
        style={{ background: 'var(--bg)' }}
        role="log"
        aria-live="polite"
      >
        {entries.length === 0 ? (
          <p className="text-muted m-0">
            {live ? (
              <>
                waiting for output
                <span className="cursor ml-1" aria-hidden />
              </>
            ) : (
              'no output recorded'
            )}
          </p>
        ) : (
          <>
            <ol className="m-0 p-0 list-none">{body}</ol>
            {live && (
              <div className="mt-1">
                <span className="cursor" aria-hidden />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

export default LogStream
