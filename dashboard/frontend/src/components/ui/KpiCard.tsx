import type { LucideIcon } from 'lucide-react'
import { motion } from 'framer-motion'
import AnimatedNumber from './AnimatedNumber'

interface KpiCardProps {
  label: string
  value: number
  icon: LucideIcon
  /** Small mono annotation under the number (e.g. "3 running now"). */
  note?: string
  /** Accent tint for the icon chip. */
  tint?: string
}

/** KPI card: icon chip, animated big number, label, optional note. */
export function KpiCard({ label, value, icon: Icon, note, tint = 'var(--accent)' }: KpiCardProps) {
  return (
    <motion.div
      className="panel !p-0 flex flex-col"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0, transition: { duration: 0.2, ease: 'easeOut' } }}
    >
      <div className="flex items-center justify-between px-4 pt-3.5 pb-0">
        <span
          className="inline-flex items-center justify-center w-8 h-8 rounded-btn"
          style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)' }}
          aria-hidden
        >
          <Icon size={16} style={{ color: tint }} />
        </span>
      </div>
      <div className="px-4 pb-3.5 pt-2">
        <div className="font-sans text-[26px] font-semibold leading-none" aria-label={String(value)}>
          <AnimatedNumber value={value} />
        </div>
        <div className="text-meta text-muted mt-1.5 font-medium uppercase tracking-wide">{label}</div>
        {note && <div className="font-mono text-meta text-muted mt-1">{note}</div>}
      </div>
    </motion.div>
  )
}

export default KpiCard
