import { useEffect, useRef, useState } from 'react'
import type { ScanLogEntry } from '../api/types'
import { TextButton } from './TextButton'

interface LogStreamProps {
  entries: ScanLogEntry[]
  /** Rendered while the source is still live (polling). */
  live?: boolean
}

/** Scrolling terminal-style log; auto-scrolls unless paused. */
export default function LogStream({ entries, live }: LogStreamProps) {
  const boxRef = useRef<HTMLDivElement>(null)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    if (paused || !boxRef.current) return
    boxRef.current.scrollTop = boxRef.current.scrollHeight
  }, [entries, paused])

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className="text-muted text-[0.786rem] tracking-wider uppercase">
          output {entries.length > 0 && `(${entries.length})`}
        </span>
        <TextButton
          label={paused ? 'resume scroll' : 'pause scroll'}
          onClick={() => setPaused((p) => !p)}
          aria-pressed={paused}
        />
      </div>
      <div
        ref={boxRef}
        className="border border-border rounded-panel bg-bg max-h-80 overflow-y-auto p-2"
        role="log"
        aria-live="polite"
      >
        {entries.length === 0 ? (
          <p className="text-muted">
            {live ? <span className="loading-text">waiting for output</span> : 'no output recorded'}
          </p>
        ) : (
          <ol className="m-0 p-0 list-none">
            {entries.map((e, i) => (
              <li key={`${e.ts}-${i}`} className="whitespace-pre-wrap break-words">
                <span className="text-muted">{e.ts}</span>{' '}
                {e.phase ? <span className="text-accent">[{e.phase}]</span> : null}{' '}
                {e.message}
              </li>
            ))}
            {live && (
              <li>
                <span className="cursor" aria-hidden />
              </li>
            )}
          </ol>
        )}
      </div>
    </div>
  )
}
