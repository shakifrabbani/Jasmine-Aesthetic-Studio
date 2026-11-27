import { memo } from 'react'
import { motion } from 'framer-motion'
import { IconBadge } from '@/components/ui'
import { getIcon } from '@/utils/iconMap'

/**
 * Reusable "why choose us" luxury card: icon badge + oversized watermark
 * icon (modern depth touch), title, and a short description.
 * @param {string} [icon] a CMS-entered icon name, e.g. "award"
 * @param {string} title
 * @param {string} [description]
 */
export const WhyChooseUsCard = memo(function WhyChooseUsCard({ icon, title, description }) {
  const Icon = getIcon(icon)

  return (
    <motion.div
      whileHover={{ y: -6 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className="shadow-soft hover:shadow-soft-lg relative flex h-full flex-col overflow-hidden rounded-lg bg-white border border-border p-8 text-center transition-shadow duration-300"
    >
      <Icon
        aria-hidden="true"
        strokeWidth={1}
        size={110}
        className="text-primary/5 absolute -top-4 -right-4"
      />

      <IconBadge icon={Icon} size="lg" strokeWidth={1.5} className="relative z-10 mx-auto" />

      {/* No line-clamp — full title/description always shows. `h-full` on
          the outer card (Grid defaults to align-items: stretch) still
          equalizes every card in a row to the tallest one's height. */}
      <h3 className="font-display text-primary-text font-semibold tracking-[0.04em] relative z-10 mt-5">{title}</h3>

      {description && <p className="relative z-10 mt-2 text-sm text-neutral-500">{description}</p>}
    </motion.div>
  )
})
