// Shared motion variants. All durations 120–300ms except decorative drift.
// <MotionConfig reducedMotion="user"> globally disables transforms for
// users who prefer reduced motion.
import type { Variants } from 'framer-motion'

export const pageTransition = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.2, ease: 'easeOut' } },
  exit: { opacity: 0, y: -8, transition: { duration: 0.15, ease: 'easeIn' } },
} as const

export const staggerContainer: Variants = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.04 },
  },
}

export const staggerItem: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.2, ease: 'easeOut' },
  },
}

export const drawerTransition = {
  initial: { x: '100%' },
  animate: { x: 0, transition: { duration: 0.2, ease: 'easeOut' } },
  exit: { x: '100%', transition: { duration: 0.15, ease: 'easeIn' } },
} as const

export const paletteTransition = {
  initial: { opacity: 0, scale: 0.97 },
  animate: { opacity: 1, scale: 1, transition: { duration: 0.15, ease: 'easeOut' } },
  exit: { opacity: 0, scale: 0.97, transition: { duration: 0.12, ease: 'easeIn' } },
} as const
