import { motion } from 'framer-motion'
import { EASE_STANDARD } from '@/animations/transitions'

/**
 * Fades its content up as it scrolls into view, once. `index` staggers the
 * items of a row. Each item watches for itself rather than inheriting from a
 * stagger parent: cards that arrive with the API's answer, after a parent has
 * already played, would otherwise stay hidden.
 */
export function Reveal({ as = 'div', index = 0, hoverLift = false, children, ...props }) {
  const Tag = motion[as]
  return (
    <Tag
      initial={{ opacity: 0, y: 24 }}
      whileInView={{
        opacity: 1,
        y: 0,
        transition: { duration: 0.5, delay: (index % 4) * 0.08, ease: EASE_STANDARD },
      }}
      viewport={{ once: true, amount: 0.15 }}
      whileHover={
        hoverLift ? { y: -6, transition: { duration: 0.25, ease: 'easeOut' } } : undefined
      }
      {...props}
    >
      {children}
    </Tag>
  )
}
