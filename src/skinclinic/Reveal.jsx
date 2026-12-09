import { motion, useReducedMotion } from 'framer-motion'
import { EASE_STANDARD } from '@/animations/transitions'

/**
 * Settles content into place without hiding a loaded picture. `index` staggers the
 * items of a row. Each item watches for itself rather than inheriting from a
 * stagger parent: cards that arrive with the API's answer, after a parent has
 * already played, would otherwise stay hidden.
 */
export function Reveal({ as = 'div', index = 0, hoverLift = false, children, ...props }) {
  const reduced = useReducedMotion()
  const Tag = motion[as]
  return (
    <Tag
      initial={reduced ? false : { y: 16 }}
      whileInView={{
        opacity: 1,
        y: 0,
        transition: { duration: reduced ? 0 : 0.35, delay: reduced ? 0 : (index % 4) * 0.04, ease: EASE_STANDARD },
      }}
      viewport={{ once: true, amount: 0.15 }}
      whileHover={
        !reduced && hoverLift ? { y: -6, transition: { duration: 0.25, ease: 'easeOut' } } : undefined
      }
      {...props}
    >
      {children}
    </Tag>
  )
}
