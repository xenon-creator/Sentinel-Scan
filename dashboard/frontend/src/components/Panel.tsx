import type { ReactNode } from 'react'

interface PanelProps {
  title: string
  children: ReactNode
  className?: string
  /** Render body without the default padding (tables, log streams). */
  flush?: boolean
}

/** Bordered box with the title sitting in the top border (┌─ title ─). */
export default function Panel({ title, children, className, flush }: PanelProps) {
  return (
    <section className={`panel${className ? ` ${className}` : ''}`}>
      <span className="panel-title">{title}</span>
      {flush ? children : <div className="p-1">{children}</div>}
    </section>
  )
}
