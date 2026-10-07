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
        className="text-primary-text text-xs font-semibold tracking-[0.2em] uppercase"
      >
        {eyebrow}
      </motion.span>
      <motion.h2 variants={fadeInUp} className="mt-2 text-4xl font-semibold xl:text-5xl">
        {title}
      </motion.h2>
      {description && (
        <motion.p variants={fadeInUp} className="mt-3 text-neutral-500">
          {description}
        </motion.p>
      )}
      {children}
    </motion.div>
  )
}
