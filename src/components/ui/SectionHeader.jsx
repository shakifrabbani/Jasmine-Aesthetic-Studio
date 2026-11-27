import { motion } from 'framer-motion'
import { fadeInUp, staggerContainer } from '@/animations/variants'
import { cn } from '@/utils/cn'

/**
 * Shared "eyebrow + heading + optional description" block used at the top
 * of nearly every section, animating in as a group via whileInView.
 * @param {string} eyebrow
 * @param {string} title
 * @param {string} [description]
 * @param {import('react').ReactNode} [children] extra content after the description (e.g. a CTA button)
 * @param {string} [className] override the wrapper's spacing/width (defaults to `mx-auto mb-14 max-w-xl text-center`)
 */
export function SectionHeader({ eyebrow, title, description, children, className }) {
  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.15 }}
      variants={staggerContainer}
      className={cn('mx-auto mb-14 max-w-xl text-center', className)}
    >
      <motion.span
        variants={fadeInUp}
        className="text-primary-text inline-flex items-center gap-3 text-xs font-semibold tracking-[0.3em] uppercase"
      >
        {eyebrow}
      </motion.span>
      <motion.h2 variants={fadeInUp} className="font-display text-primary-text mt-3 text-3xl font-semibold tracking-[0.04em] sm:text-4xl">
        {title}
      </motion.h2>
      <motion.span variants={fadeInUp} aria-hidden="true" className="mt-5 flex items-center justify-center gap-3">
        <span className="bg-gold h-px w-16" />
        <span className="bg-gold h-2 w-2 rotate-45" />
        <span className="bg-gold h-px w-16" />
      </motion.span>
      {description && (
        <motion.p variants={fadeInUp} className="mt-4 text-neutral-500">
          {description}
        </motion.p>
      )}
      {children}
    </motion.div>
  )
}
