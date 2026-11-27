import horizontalCrimson from '@/assets/clinic/logo-horizontal-crimson.svg'
import horizontalGold from '@/assets/clinic/logo-horizontal-gold.svg'
import stackedCrimson from '@/assets/clinic/logo-stacked-crimson.svg'
import stackedGold from '@/assets/clinic/logo-stacked-gold.svg'
import symbolCrimson from '@/assets/clinic/logo-symbol-crimson.svg'
import symbolGold from '@/assets/clinic/logo-symbol-gold.svg'
import lotusPattern from '@/assets/clinic/lotus-pattern.svg'
import { cn } from '@/utils/cn'

/*
 * The graphic language of the brand guidelines: the logo, the golden line, the
 * petal arch and the lotus pattern.
 */

const LOGOS = {
  horizontal: { gold: horizontalGold, crimson: horizontalCrimson, width: 800, height: 163 },
  stacked: { gold: stackedGold, crimson: stackedCrimson, width: 600, height: 373 },
  symbol: { gold: symbolGold, crimson: symbolCrimson, width: 400, height: 265 },
}

/**
 * The official logo, taken from the guidelines' own artwork. Gold on crimson
 * or garnet, crimson on ivory, white or blush: no other colours, no shadow, no
 * transparency. Size it by one side only, at least 160px wide for a lockup.
 */
export function ClinicLogo({ layout = 'horizontal', onDark, alt = '', className }) {
  const { gold, crimson, width, height } = LOGOS[layout]
  return <img src={onDark ? gold : crimson} alt={alt} width={width} height={height} draggable="false" className={cn('max-w-none select-none', className)} />
}

/** A fine gold rule, with the diamond between its halves when centred. */
export function GoldenLine({ centred, className }) {
  if (!centred) return <span aria-hidden="true" className={cn('bg-clinic-gold block h-px max-w-full', className ?? 'w-16')} />
  return (
    <span aria-hidden="true" className={cn('flex items-center justify-center gap-3', className)}>
      <span className="bg-clinic-gold h-px w-16" />
      <span className="bg-clinic-gold h-2 w-2 rotate-45" />
      <span className="bg-clinic-gold h-px w-16" />
    </span>
  )
}

/** The repeating lotus, for crimson and garnet grounds. Its parent is `relative`. */
export function LotusPattern({ className }) {
  return <span aria-hidden="true" className={cn('pointer-events-none absolute inset-0', className)} style={{ backgroundImage: `url("${lotusPattern}")` }} />
}

/** Crimson deepening to garnet, as on the gift voucher and the reception wall. */
export const CRIMSON_GROUND = 'bg-linear-to-br from-[#7e0f1b] to-[#45080f] text-[#faf5ec]'

/** Small caps label above a headline. */
export function Eyebrow({ onDark, className, children }) {
  return <p className={cn('text-xs font-semibold tracking-[0.3em] uppercase', onDark ? 'text-clinic-gold' : 'text-clinic-brand', className)}>{children}</p>
}

/** A line icon in a gold-edged crimson circle. */
export function IconCircle({ icon: Icon, className }) {
  return (
    <span className={cn('border-clinic-gold text-clinic-gold flex h-12 w-12 shrink-0 items-center justify-center rounded-full border bg-[#7e0f1b]', className)}>
      <Icon size={21} strokeWidth={1.3} />
    </span>
  )
}
