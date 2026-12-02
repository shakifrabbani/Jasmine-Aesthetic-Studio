import stackedGold from '@/assets/studio/studio-logo-stacked-gold.svg'
import symbolCrimson from '@/assets/studio/studio-logo-symbol-crimson.svg'
import symbolGold from '@/assets/studio/studio-logo-symbol-gold.svg'
import wordmarkCrimson from '@/assets/studio/studio-logo-wordmark-crimson.svg'
import wordmarkGold from '@/assets/studio/studio-logo-wordmark-gold.svg'
import { cn } from '@/utils/cn'

const BRAND = 'Jasmine Aesthetic Studio'

/**
 * The official symbol (Brand Guidelines, 2026), never redrawn: Lotus Gold on
 * the crimson sidebar and other dark surfaces (`surface="dark"`), crimson on
 * light ones. Size it by height (e.g. "h-10"): the width follows.
 */
export function BrandLogo({ surface = 'light', className }) {
  return (
    <img
      src={surface === 'dark' ? symbolGold : symbolCrimson}
      alt={BRAND}
      width="400"
      height="265"
      draggable="false"
      className={cn('h-10 w-auto shrink-0 object-contain select-none', className)}
    />
  )
}

/** The JASMINE / AESTHETIC STUDIO wordmark of the logo. `size="lg"` for login and brand moments. */
export function BrandName({ surface = 'light', size = 'md', align = 'left', className }) {
  return (
    <img
      src={surface === 'dark' ? wordmarkGold : wordmarkCrimson}
      alt=""
      width="600"
      height="138"
      draggable="false"
      className={cn(
        'w-auto max-w-none shrink-0 select-none',
        { sm: 'h-7', md: 'h-9', lg: 'h-20' }[size],
        align === 'center' && 'mx-auto',
        className,
      )}
    />
  )
}

/** The whole logo, stacked, in gold: the top of the sidebar and the login panel. 160px wide at least. */
export function BrandLockup({ className }) {
  return (
    <img
      src={stackedGold}
      alt={BRAND}
      width="600"
      height="370"
      draggable="false"
      className={cn('h-auto select-none', className ?? 'w-40')}
    />
  )
}

/**
 * Mark + name, with a small label under it saying where you are
 * ("Admin Panel"). Used at the top of the sidebar.
 */
export function BrandWordmark({ surface = 'light', label = 'Admin Panel', className }) {
  const onDark = surface === 'dark'

  return (
    <span className={cn('flex min-w-0 items-center gap-3', className)}>
      <BrandLogo surface={surface} className="h-10" />
      <span className="min-w-0">
        <BrandName surface={surface} />
        {label && (
          <span
            className={cn(
              'mt-1.5 block truncate text-[10px] leading-none font-medium tracking-[0.18em] uppercase',
              onDark ? 'text-primary-light' : 'text-gray-500',
            )}
          >
            {label}
          </span>
        )}
      </span>
    </span>
  )
}
