import { motion } from 'framer-motion'
import { Button } from '@/components/ui'
import { fadeInUp, staggerContainer } from '@/animations/variants'

/**
 * One carousel slide's text content — animates in/out via variant
 * propagation from the parent's `initial`/`animate`/`exit` (see Hero.jsx).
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
      className="flex max-w-xl flex-col items-start gap-5 text-left"
    >
      {badgeText && (
        <motion.span
          variants={fadeInUp}
          className="bg-primary/15 text-primary-text dark:text-primary-tint border-primary/40 rounded-full border px-4 py-1.5 text-xs font-medium tracking-[0.2em] uppercase"
        >
          {badgeText}
        </motion.span>
      )}

      <h1 className="font-display leading-[1.1] font-semibold">
        <motion.span variants={fadeInUp} className="block text-4xl xl:text-5xl">
          {heading}
        </motion.span>
        {highlightedHeading && (
          <motion.span
            variants={fadeInUp}
            className="font-script text-primary block text-6xl leading-tight font-semibold italic xl:text-7xl"
          >
            {highlightedHeading}
          </motion.span>
        )}
      </h1>

      {/*
        Fixed-height reserve (line-clamp caps the max, min-h reserves space
        even for a one-line description) — CMS-entered descriptions vary a
        lot in length per slide, and without this the button row below
        visibly shifts up/down as the carousel cycles between slides.
      */}
      <motion.p
        variants={fadeInUp}
        className="line-clamp-3 min-h-[4.5rem] max-w-md text-base text-neutral-600 dark:text-white/60"
      >
        {description}
      </motion.p>

      <motion.div
        variants={fadeInUp}
        className="mt-2 flex w-full flex-nowrap gap-3 sm:w-auto sm:gap-4"
      >
        {primaryText && (
          <Button
            to={primaryLink || '/book'}
            variant="primary"
            size="md"
            className="flex-1 tracking-wide uppercase sm:flex-none"
          >
            {primaryText}
          </Button>
        )}
        {secondaryText && (
          <Button
            to={secondaryLink || '/#services'}
            variant="secondary-adaptive"
            size="md"
            className="flex-1 tracking-wide uppercase sm:flex-none"
          >
            {secondaryText}
          </Button>
        )}
      </motion.div>
    </motion.div>
  )
}
