import type { ReactNode } from 'react'
import { motion } from 'framer-motion'

interface PanelProps {
  title?: string
  actions?: ReactNode
  children: ReactNode
  className?: string
  /** Animate in on mount (staggered entrance). */
  animateIn?: boolean
}

/** Bordered surface card with a sans section title and optional actions. */
export function Panel({ title, actions, children, className, animateIn }: PanelProps) {
  return (
    <motion.section
      initial={animateIn ? { opacity: 0, y: 8 } : undefined}
      animate={animateIn ? { opacity: 1, y: 0, transition: { duration: 0.2, ease: 'easeOut' } } : undefined}
      className={`panel${className ? ` ${className}` : ''}`}
    >
      {(title || actions) && (
        <div className="flex items-center justify-between gap-3 px-4 pt-3 pb-2">
          {title && (
            <h3 className="panel-title !p-0">{title}</h3>
          )}
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </motion.section>
  )
}

/** Page heading block: 28px sans title + muted subtitle. */
export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string
  subtitle?: string
  actions?: ReactNode
}) {
  return (
    <div className="flex items-end justify-between gap-4 flex-wrap">
      <div>
        <h1 className="text-page-title m-0" style={{ fontFamily: 'var(--font-sans)' }}>
          {title}
        </h1>
        {subtitle && <p className="text-meta text-muted m-0 mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  )
}

export default Panel
