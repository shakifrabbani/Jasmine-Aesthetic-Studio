import { useEffect, useRef, useState } from 'react'
import { animate } from 'framer-motion'

/**
 * Animates a number from 0 to `target` using Framer Motion's imperative
 * `animate()` (RAF-driven, not an effect+setState mirror — updates happen
 * inside its `onUpdate` callback, not synchronously in the effect body).
 * Runs once; pass `startWhen` (e.g. from `useInView`) to defer until visible.
 */
export function useCountUp(target, { duration = 1.6, startWhen = true, decimals = 0 } = {}) {
  const [value, setValue] = useState(0)
  const hasAnimated = useRef(false)

  useEffect(() => {
    if (!startWhen || hasAnimated.current) return undefined
    hasAnimated.current = true

    const factor = 10 ** decimals
    const controls = animate(0, target, {
      duration,
      ease: 'easeOut',
      onUpdate: (latest) => setValue(Math.round(latest * factor) / factor),
    })

    return () => controls.stop()
  }, [target, duration, startWhen, decimals])

  return value
}
