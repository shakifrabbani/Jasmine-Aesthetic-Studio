import markBurgundy from '../../assets/brand/jasmine-mark-burgundy.png'
import markWhite from '../../assets/brand/jasmine-mark-white.png'

const BRAND = 'Jasmine Aesthetic Studio'

/**
 * The official mark — the lotus-and-profile cut out of the supplied logo
 * (same files as the website and admin panel), never redrawn. Burgundy on
 * light surfaces, white on `surface="dark"` (sidebar, screensaver, the login
 * brand panel). Size it by height (e.g. "h-12"): the width follows, so it is
 * never stretched.
 */
export function BrandLogo({ surface = 'light', className = 'h-12' }) {
  return (
    <img
      src={surface === 'dark' ? markWhite : markBurgundy}
      alt={BRAND}
      width="652"
      height="510"
      draggable="false"
      className={`w-auto shrink-0 select-none ${className}`}
    />
  )
}

/** The name in the logo's lettering: JASMINE over the business (AESTHETIC STUDIO or SKIN CLINIC). */
export function BrandName({ surface = 'light', size = 'md', align = 'left', className = '', business = 'AESTHETIC STUDIO' }) {
  const onDark = surface === 'dark'
  const sizes = { sm: ['text-base', 'text-[8px]'], md: ['text-xl', 'text-[10px]'], lg: ['text-5xl', 'text-base'] }[size]
  return (
    <span className={`flex flex-col leading-none ${align === 'center' ? 'items-center text-center' : ''} ${className}`}>
      <span className={`font-brand font-semibold tracking-[0.12em] ${sizes[0]} ${onDark ? 'text-white' : 'text-primary'}`}>JASMINE</span>
      <span className={`font-brand mt-1 tracking-[0.24em] ${sizes[1]} ${onDark ? 'text-white/75' : 'text-neutral-600'}`}>{business}</span>
    </span>
  )
}

/** The white mark on a burgundy tile — the app's own icon, as the taskbar shows it. */
export function BrandBadge({ className = 'h-20 w-20' }) {
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-[22%] bg-primary shadow-soft-lg ${className}`}>
      <BrandLogo surface="dark" className="h-[56%]" />
    </span>
  )
}
