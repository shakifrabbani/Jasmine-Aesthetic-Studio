import { motion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui'
import { fadeInUp, staggerContainer } from '@/animations/variants'

const SERVICES = ['Manicure', 'Pedicure', 'Gel', 'Extensions', 'Nail Art']

/**
 * One carousel slide's copy — animates in/out via variant propagation from
 * the parent's AnimatePresence (see Hero.jsx). The highlighted words get the
 * brand gradient and a hand-drawn swash that draws itself in.
 * @param {{badge_text?:string, heading:string, highlighted_heading?:string, description?:string, primary_button_text?:string, primary_button_link?:string, secondary_button_text?:string, secondary_button_link?:string}} slide
 */
export function HeroSlide({ slide }) {
  const {
    badge_text: badgeText,
    heading,
    highlighted_heading: highlightedHeading,
    description,
    primary_button_text: primaryText,
    primary_button_link: primaryLink,
    secondary_button_text: secondaryText,
    secondary_button_link: secondaryLink,
  } = slide

  return (
    <motion.div
      initial="hidden"
      animate="visible"
      exit="hidden"
      variants={staggerContainer}
      className="flex max-w-xl flex-col items-start text-left"
    >
      {badgeText && (
        <motion.span
          variants={fadeInUp}
          className="border-primary/25 text-primary-text dark:text-primary-tint inline-flex items-center gap-2.5 rounded-full border bg-white/80 px-4 py-1.5 text-[11px] font-semibold tracking-[0.25em] uppercase shadow-sm backdrop-blur dark:border-white/15 dark:bg-white/5"
        >
          <span className="hero-ping bg-primary h-1.5 w-1.5 rounded-full" />
          {badgeText}
        </motion.span>
      )}

      <h1 className="font-display lg:short:mt-4 mt-6 leading-[1.04] font-semibold tracking-tight">
        <motion.span
          variants={fadeInUp}
          className="lg:short:text-[3rem] lg:shorter:text-[2.75rem] block text-[2.6rem] text-balance sm:text-5xl xl:text-6xl"
        >
          {heading}
        </motion.span>
        {highlightedHeading && (
          <motion.span variants={fadeInUp} className="relative mt-1 inline-block pr-3 pb-3">
            <span className="via-primary font-script lg:short:text-[4.5rem] lg:shorter:text-[4rem] block bg-gradient-to-r from-[#ff4fa8] to-[#b0005f] bg-clip-text text-[3.4rem] leading-[1.08] font-semibold text-transparent italic sm:text-7xl xl:text-[5.5rem]">
              {highlightedHeading}
            </span>
            <svg
              aria-hidden="true"
              viewBox="0 0 300 18"
              preserveAspectRatio="none"
              className="text-primary/70 absolute right-2 bottom-0 left-1 h-3 w-[calc(100%-0.75rem)]"
            >
              <motion.path
                d="M3 13 C 70 3, 150 3, 297 9"
                fill="none"
                stroke="currentColor"
                strokeWidth="4"
                strokeLinecap="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.9, delay: 0.35, ease: 'easeOut' }}
              />
            </svg>
          </motion.span>
        )}
      </h1>

      {/*
        Fixed-height reserve (line-clamp caps the max, min-h reserves space
        even for a one-line description) — CMS-entered descriptions vary a
        lot in length per slide, and without this the controls below shift.
      */}
      <motion.p
        variants={fadeInUp}
        className="lg:short:mt-3 lg:short:text-base mt-5 line-clamp-3 min-h-[4.75rem] max-w-md text-base leading-relaxed text-neutral-600 sm:text-lg dark:text-white/70"
      >
        {description}
      </motion.p>

      <motion.div
        variants={fadeInUp}
        className="lg:short:mt-6 mt-8 flex w-full flex-nowrap gap-3 sm:w-auto sm:gap-4"
      >
        {primaryText && (
          <Button
            to={primaryLink || '/book'}
            variant="primary"
            size="lg"
            pill
            className="group lg:shorter:py-3 flex-1 text-base font-semibold shadow-[0_16px_36px_-12px_rgba(230,0,126,0.85)] sm:flex-none sm:px-8"
          >
            {primaryText}
            <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" />
          </Button>
        )}
        {secondaryText && (
          <Button
            to={secondaryLink || '/#services'}
            variant="secondary-adaptive"
            size="lg"
            pill
            className="lg:shorter:py-3 flex-1 text-base font-semibold sm:flex-none sm:px-8"
          >
            {secondaryText}
          </Button>
        )}
      </motion.div>

      <motion.ul
        variants={fadeInUp}
        className="lg:short:hidden mt-8 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium tracking-[0.2em] text-neutral-500 uppercase dark:text-white/50"
      >
        {SERVICES.map((service, index) => (
          <li key={service} className="flex items-center gap-3">
            {index > 0 && (
              <span aria-hidden="true" className="bg-primary/60 h-1 w-1 rounded-full" />
            )}
            {service}
          </li>
        ))}
      </motion.ul>
    </motion.div>
  )
}
