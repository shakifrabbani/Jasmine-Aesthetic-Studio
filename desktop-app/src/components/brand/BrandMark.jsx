import logo from '../../assets/brand/logo.svg'
import logoOnDark from '../../assets/brand/logo-on-dark.svg'

const BRAND = "Trending Nail Bar by Layb's"

/**
 * The salon's logo — the client's artwork traced to SVG (same files as the
 * website and admin panel). Its black lettering turns white on
 * `surface="dark"` (sidebar, screensaver); the default suits light surfaces.
 */
export function BrandLogo({ surface = 'light', className = 'h-12 w-12' }) {
  return (
    <img
      src={surface === 'dark' ? logoOnDark : logo}
      alt={BRAND}
      width="1080"
      height="1080"
      draggable="false"
      className={`shrink-0 select-none ${className}`}
    />
  )
}

/**
 * The logo on a white disc — for brand-pink surfaces, where the pink half of
 * the artwork would otherwise disappear into the background.
 */
export function BrandBadge({ className = 'h-20 w-20' }) {
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-full bg-white shadow-soft-lg ${className}`}>
      <BrandLogo className="h-[86%] w-[86%]" />
    </span>
  )
}
