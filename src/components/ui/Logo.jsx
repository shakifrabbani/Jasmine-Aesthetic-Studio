import horizontalCrimson from '@/assets/studio/studio-logo-horizontal-crimson.svg'
import horizontalGold from '@/assets/studio/studio-logo-horizontal-gold.svg'
import stackedCrimson from '@/assets/studio/studio-logo-stacked-crimson.svg'
import stackedGold from '@/assets/studio/studio-logo-stacked-gold.svg'
import symbolCrimson from '@/assets/studio/studio-logo-symbol-crimson.svg'
import symbolGold from '@/assets/studio/studio-logo-symbol-gold.svg'
import { useTheme } from '@/providers/ThemeContext'
import { SITE_CONFIG } from '@/config/site'
import { cn } from '@/utils/cn'

/** Each artwork's own proportions, so it is never stretched. */
const ART = {
  lockup: { gold: horizontalGold, crimson: horizontalCrimson, width: 800, height: 163 },
  stacked: { gold: stackedGold, crimson: stackedCrimson, width: 600, height: 370 },
  mark: { gold: symbolGold, crimson: symbolCrimson, width: 400, height: 265 },
}

/**
 * The official Jasmine Aesthetic Studio logo, taken from the Brand
 * Guidelines' own artwork (never redrawn), in the clinic's colours.
 *
 * - `variant="lockup"` (default): the symbol beside JASMINE / AESTHETIC STUDIO
 * - `layout="stacked"`: the name under the symbol (footer, brand moments)
 * - `variant="mark"`: the symbol alone
 *
 * Lotus Gold on crimson and other dark grounds, crimson on light ones. By
 * default it follows the site theme; pass `surface="dark" | "light"` to pin it.
 * Size it by one side (`markClassName`, e.g. "h-12" or "w-44"): the other
 * follows. A lockup is at least 160px wide on screen.
 */
export function Logo({ surface, variant = 'lockup', layout = 'inline', className, markClassName }) {
  const { theme } = useTheme()
  const onDark = surface ? surface === 'dark' : theme === 'dark'
  const art = ART[variant === 'mark' ? 'mark' : layout === 'stacked' ? 'stacked' : 'lockup']
  const byWidth = /(^|\s)w-/.test(markClassName ?? '')

  return (
    <img
      src={onDark ? art.gold : art.crimson}
      alt={SITE_CONFIG.fullName}
      width={art.width}
      height={art.height}
      decoding="async"
      draggable="false"
      className={cn(
        'max-w-none shrink-0 select-none',
        byWidth ? 'h-auto' : 'w-auto',
        markClassName ?? 'h-12',
        className,
      )}
    />
  )
}
