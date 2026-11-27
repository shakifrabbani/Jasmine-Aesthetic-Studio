import { motion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { fadeInUp, staggerContainer } from '@/animations/variants'
import { cn } from '@/utils/cn'

const SERVICES = ['Nails', 'Facials', 'Hair', 'Bridal']
const BADGE_SIZE = 'text-[11px]'
const HEADING_SIZE =
  'lg:short:text-[3rem] lg:shorter:text-[2.75rem] text-[2.6rem] sm:text-5xl xl:text-6xl'
const HIGHLIGHT_SIZE =
  'lg:short:text-[4.5rem] lg:shorter:text-[4rem] text-[3.4rem] sm:text-7xl xl:text-[5.5rem]'
const DESCRIPTION_SIZE = 'lg:short:text-base max-w-md text-base sm:text-lg'

/**
 * One carousel slide's copy — animates in/out via variant propagation from
 * the parent's AnimatePresence (see Hero.jsx). The highlighted words get the
 * brand gradient and a hand-drawn swash that draws itself in.
 * @param {{badge_text?:string, heading:string, highlighted_heading?:string, description?:string, primary_button_text?:string, primary_button_link?:string, secondary_button_text?:string, secondary_button_link?:string}} slide
 * @param {string[]} [services] the line under the buttons; empty for none
 * @param {string} [badgeSize] type size of the badge
 * @param {string} [headingSize] type size of the heading
 * @param {string} [highlightSize] type size of the highlighted words — smaller when they are long
 * @param {string} [descriptionSize] type size and line length of the description
 * @param {string} [buttonClass] added to both buttons
 */
export function HeroSlide({
  slide,
  services = SERVICES,
  badgeSize = BADGE_SIZE,
  headingSize = HEADING_SIZE,
  highlightSize = HIGHLIGHT_SIZE,
  descriptionSize = DESCRIPTION_SIZE,
  buttonClass,
}) {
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
          className={cn(
            'border-primary/25 text-primary-text dark:text-primary-tint inline-flex items-center gap-2.5 rounded-full border bg-white/80 px-4 py-1.5 font-semibold tracking-[0.25em] uppercase shadow-sm backdrop-blur dark:border-white/15 dark:bg-white/5',
            badgeSize,
          )}
        >
          <span className="hero-ping h-1.5 w-1.5 rounded-full bg-(--hero-accent)" />
          {badgeText}
        </motion.span>
      )}

      <h2 className="font-display lg:short:mt-4 mt-6 leading-[1.04] font-semibold tracking-tight">
        <motion.span variants={fadeInUp} className={cn('block text-balance', headingSize)}>
          {heading}
        </motion.span>
        {highlightedHeading && (
          <motion.span variants={fadeInUp} className="relative mt-1 inline-block pb-3">
            <span
              className={cn(
                'font-script -ml-3 block bg-gradient-to-r from-(--hero-highlight-from) via-(--hero-highlight-via) to-(--hero-highlight-to) bg-clip-text pr-4 pb-1 pl-3 leading-[1.08] font-semibold text-transparent italic',
                highlightSize,
              )}
            >
              {highlightedHeading}
            </span>
            <svg
              aria-hidden="true"
              viewBox="0 0 300 18"
              preserveAspectRatio="none"
              className="text-primary/70 dark:text-primary-light/70 absolute right-2 bottom-0 left-1 h-3 w-[calc(100%-0.75rem)]"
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
      </h2>

      {/*
        Fixed-height reserve (line-clamp caps the max, min-h reserves space
        even for a one-line description) — CMS-entered descriptions vary a
        lot in length per slide, and without this the controls below shift.
      */}
      <motion.p
        variants={fadeInUp}
        className={cn(
          'lg:short:mt-3 mt-5 line-clamp-3 min-h-[4.75rem] leading-relaxed text-neutral-600 dark:text-white/70',
          descriptionSize,
        )}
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
            className={cn(
              'group lg:shorter:py-3 flex-1 text-base font-semibold shadow-[0_16px_36px_-12px_rgba(122,22,40,0.7)] sm:flex-none sm:px-8',
              buttonClass,
            )}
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
            className={cn(
              'lg:shorter:py-3 flex-1 text-base font-semibold sm:flex-none sm:px-8',
              buttonClass,
            )}
          >
            {secondaryText}
          </Button>
        )}
      </motion.div>

      {services.length > 0 && (
        <motion.ul
          variants={fadeInUp}
          className="lg:short:hidden mt-8 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium tracking-[0.2em] text-neutral-500 uppercase dark:text-white/75"
        >
          {services.map((service, index) => (
            <li key={service} className="flex items-center gap-3">
              {index > 0 && (
                <span aria-hidden="true" className="bg-primary/60 h-1 w-1 rounded-full" />
              )}
              {service}
            </li>
          ))}
        </motion.ul>
      )}
    </motion.div>
  )
}
