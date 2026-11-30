import type { ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import { drawerTransition } from '../../lib/motion'
import { TextButton } from './Buttons'

interface DrawerProps {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}

/**
 * Animated slide-over panel from the right. Used for finding details,
 * enrichment data and report previews. Closes on backdrop click / Escape.
 */
export function Drawer({ open, onClose, title, children }: DrawerProps) {
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="palette-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={onClose}
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="fixed right-0 top-0 h-full w-full sm:w-[440px] z-[70] border-l border-line"
            style={{ background: 'var(--bg-elevated)' }}
            initial={drawerTransition.initial}
            animate={drawerTransition.animate}
            exit={drawerTransition.exit}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-line">
              <h2 className="text-section-title m-0">{title}</h2>
              <TextButton
                label={<X size={14} aria-hidden />}
                variant="ghost"
                onClick={onClose}
                aria-label="close panel"
              />
            </div>
            <div className="overflow-y-auto p-4" style={{ height: 'calc(100% - 53px)' }}>
              {children}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}

export default Drawer
