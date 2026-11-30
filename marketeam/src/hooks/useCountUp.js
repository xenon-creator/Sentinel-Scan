import { useState, useEffect } from 'react'

export function useCountUp(target, duration, delay) {
  const [value, setValue] = useState(0)

  useEffect(() => {
    const timer = setTimeout(() => {
      const startTime = performance.now()
      const animate = (now) => {
        const elapsed = now - startTime
        const progress = Math.min(elapsed / duration, 1)
        const eased = 1 - Math.pow(1 - progress, 3)
        setValue(Math.round(eased * target))
        if (progress < 1) requestAnimationFrame(animate)
      }
      requestAnimationFrame(animate)
    }, delay)
    return () => clearTimeout(timer)
  }, [target, duration, delay])

  return value
}
