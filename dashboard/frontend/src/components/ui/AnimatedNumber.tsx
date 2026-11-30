import { useEffect, useRef, useState } from 'react'

interface AnimatedNumberProps {
  value: number
  /** Decimal places to render. */
  decimals?: number
  /** Animation duration in ms. */
  duration?: number
  className?: string
}

/**
 * Count-up number: animates from the previous value on every change
 * (from 0 on first mount). Honors prefers-reduced-motion by snapping.
 */
export function AnimatedNumber({
  value,
  decimals = 0,
  duration = 600,
  className,
}: AnimatedNumberProps) {
  const [display, setDisplay] = useState(() => value.toFixed(decimals))
  const prev = useRef(0)
  const frame = useRef(0)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      prev.current = value
      const id = requestAnimationFrame(() => setDisplay(value.toFixed(decimals)))
      return () => cancelAnimationFrame(id)
    }
    const from = prev.current
    const start = performance.now()
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / duration)
      const eased = 1 - Math.pow(1 - p, 2)
      setDisplay((from + (value - from) * eased).toFixed(decimals))
      if (p < 1) {
        frame.current = requestAnimationFrame(tick)
      } else {
        prev.current = value
      }
    }
    frame.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame.current)
  }, [value, decimals, duration])

  return (
    <span className={className} style={{ fontVariantNumeric: 'tabular-nums' }}>
      {display}
    </span>
  )
}

export default AnimatedNumber
