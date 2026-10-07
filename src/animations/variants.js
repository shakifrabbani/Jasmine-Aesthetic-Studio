import { transitions } from './transitions'

/**
 * Reusable Framer Motion variants — import into any component instead of
 * inlining `initial`/`animate` objects, so motion stays consistent site-wide.
 *
 * @example
 * <motion.div variants={fadeInUp} initial="hidden" animate="visible">
 */
export const fadeInUp = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0, transition: transitions.base },
}

export const fadeIn = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: transitions.base },
}

export const scaleIn = {
  hidden: { opacity: 0, scale: 0.96 },
  visible: { opacity: 1, scale: 1, transition: transitions.base },
}

/** Wrap a list container with this, and each child with `fadeInUp`, for a staggered reveal. */
export const staggerContainer = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.08 },
  },
}
