import { AnimatePresence, motion } from 'framer-motion'
import type { LucideIcon } from 'lucide-react'

export interface StepperStep {
  label: string
  detail?: string
  icon: LucideIcon
}

/**
 * Vertical stepper for the "what will happen" panel. Re-animates when the
 * `activeKey` (scanner choice) changes.
 */
export function Stepper({
  steps,
  activeKey,
}: {
  steps: StepperStep[]
  activeKey: string
}) {
  return (
    <AnimatePresence mode="wait">
      <motion.ol
        key={activeKey}
        className="m-0 p-0 list-none"
        initial="hidden"
        animate="show"
        exit={{ opacity: 0, transition: { duration: 0.12 } }}
        variants={{ hidden: {}, show: { transition: { staggerChildren: 0.05 } } }}
      >
        {steps.map((step, i) => {
          const Icon = step.icon
          return (
            <motion.li
              key={step.label}
              variants={{
                hidden: { opacity: 0, x: -8 },
                show: { opacity: 1, x: 0, transition: { duration: 0.18, ease: 'easeOut' } },
              }}
              className="flex gap-3 relative"
              style={{ paddingBottom: i === steps.length - 1 ? 0 : 16 }}
            >
              {/* connector line */}
              {i < steps.length - 1 && (
                <span
                  aria-hidden
                  className="absolute left-[13px] top-7 bottom-0 w-px"
                  style={{ background: 'var(--border-strong)' }}
                />
              )}
              <span
                className="relative inline-flex items-center justify-center w-7 h-7 rounded-full shrink-0"
                style={{
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-strong)',
                }}
              >
                <Icon size={13} style={{ color: 'var(--accent-hover)' }} aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block font-sans text-body font-medium leading-tight">
                  {step.label}
                </span>
                {step.detail && (
                  <span className="block text-meta text-muted font-mono mt-0.5">
                    {step.detail}
                  </span>
                )}
              </span>
            </motion.li>
          )
        })}
      </motion.ol>
    </AnimatePresence>
  )
}

export default Stepper
