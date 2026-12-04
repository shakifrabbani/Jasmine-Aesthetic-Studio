import symbolCrimson from '../../assets/brand/jasmine-symbol-crimson.svg'
import symbolGold from '../../assets/brand/jasmine-symbol-gold.svg'

const BRAND = 'Jasmine Aesthetic Studio'

/**
 * The official symbol, the lotus and profile, from the Brand Guidelines' own
 * artwork (the same file as the website's logo), never redrawn. As on the
 * website: Lotus Gold on crimson and other dark grounds (sidebar,
 * screensaver, the login brand panel), crimson on light ones. Size it by
 * height (e.g. "h-12"): the width follows, so it is never stretched.
 */
export function BrandLogo({ surface = 'light', className = 'h-12' }) {
  return (
    <img
      src={surface === 'dark' ? symbolGold : symbolCrimson}
      alt={BRAND}
      width="400"
      height="265"
      draggable="false"
      className={`w-auto shrink-0 select-none ${className}`}
    />
  )
}

/** The name in the logo's lettering: JASMINE over the business (AESTHETIC STUDIO or SKIN CLINIC), gold on dark as in the website's header. */
export function BrandName({ surface = 'light', size = 'md', align = 'left', className = '', business = 'AESTHETIC STUDIO' }) {
  const onDark = surface === 'dark'
  const sizes = { sm: ['text-base', 'text-[8px]'], md: ['text-xl', 'text-[10px]'], lg: ['text-5xl', 'text-base'] }[size]
  return (
    <span className={`flex flex-col leading-none ${align === 'center' ? 'items-center text-center' : ''} ${className}`}>
      <span className={`font-brand font-semibold tracking-[0.12em] ${sizes[0]} ${onDark ? 'text-gold' : 'text-primary'}`}>JASMINE</span>
      <span className={`font-brand mt-1 tracking-[0.24em] ${sizes[1]} ${onDark ? 'text-gold/80' : 'text-neutral-600'}`}>{business}</span>
    </span>
  )
}

/** The gold symbol on a crimson tile: the app's own icon, as the taskbar shows it. */
export function BrandBadge({ className = 'h-20 w-20' }) {
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-[22%] bg-primary shadow-soft-lg ${className}`}>
      <BrandLogo surface="dark" className="h-[56%]" />
    </span>
  )
}
