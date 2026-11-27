import { forwardRef } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { cn } from '@/utils/cn'

const MotionLink = motion.create(Link)

const VARIANT_CLASSES = {
  primary: 'bg-primary text-white hover:bg-primary-hover hover:shadow-brand',
  dark: 'bg-black text-white hover:bg-brand-maroon',
  // Ivory on crimson bands (the header), crimson lettering.
  light: 'bg-[#faf5ec] text-primary hover:bg-[#efddb4]',
  secondary: 'bg-transparent border border-black text-black hover:bg-black hover:text-white',
  'secondary-inverse':
    'bg-transparent border border-white/50 text-white hover:bg-white hover:text-black',
  // Outline button for theme-following bands (hero, offers): dark outline on
  // the light theme's white band, white outline on the dark theme's maroon one.
  'secondary-adaptive':
    'bg-transparent border border-black text-black hover:bg-black hover:text-white dark:border-white/50 dark:text-white dark:hover:bg-white dark:hover:text-black',
  ghost:
    'bg-transparent text-primary-text p-0 hover:text-primary-hover dark:text-primary-light dark:hover:text-white',
}

const SIZE_CLASSES = {
  sm: 'px-4 py-2 text-sm',
  md: 'px-5 py-3 text-base',
  lg: 'px-6 py-4 text-lg',
}

/**
 * Design-system Button. Polymorphic: pass `to` to render as a real
 * `<Link>` styled identically instead of a `<button>` — never wrap a
 * `<Button>` in a `<Link>` yourself, that nests two interactive elements
 * (a real accessibility bug: two focus stops/tap targets for one action).
 * @param {'primary'|'dark'|'secondary'|'secondary-inverse'|'secondary-adaptive'|'ghost'} variant
 * @param {'sm'|'md'|'lg'} size
 * @param {boolean} [pill] fully rounded corners instead of the default rounded-lg — for standalone pill-shaped CTAs (e.g. a per-person "Book with X" button)
 * @param {string} [to] render as a react-router `<Link>` to this path instead of a `<button>`
 * @param {string} [href] render as a plain `<a>` (external URLs, tel:, mailto:) instead of a `<button>`
 */
export const Button = forwardRef(function Button(
  {
    variant = 'primary',
    size = 'md',
    pill: _pill,
    to,
    href,
    className,
    disabled,
    children,
    ...props
  },
  ref,
) {
  const sharedClassName = cn(
    'inline-flex items-center justify-center gap-2 font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50',
    // Pills throughout, as in the Brand Guidelines (`pill` is kept for the callers that pass it).
    'rounded-full',
    VARIANT_CLASSES[variant],
    variant !== 'ghost' && SIZE_CLASSES[size],
    className,
  )
  const motionProps = {
    whileHover: disabled ? undefined : { scale: 1.02 },
    whileTap: disabled ? undefined : { scale: 0.98 },
    transition: { duration: 0.15 },
  }

  if (to) {
    return (
      <MotionLink ref={ref} to={to} className={sharedClassName} {...motionProps} {...props}>
        {children}
      </MotionLink>
    )
  }

  if (href) {
    return (
      <motion.a ref={ref} href={href} className={sharedClassName} {...motionProps} {...props}>
        {children}
      </motion.a>
    )
  }

  return (
    <motion.button
      ref={ref}
      disabled={disabled}
      className={sharedClassName}
      {...motionProps}
      {...props}
    >
      {children}
    </motion.button>
  )
})
