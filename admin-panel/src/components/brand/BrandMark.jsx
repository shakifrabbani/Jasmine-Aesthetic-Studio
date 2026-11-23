import logo from '@/assets/brand/logo.svg'
import logoOnDark from '@/assets/brand/logo-on-dark.svg'
import { cn } from '@/utils/cn'

const BRAND = "Jasmine Aesthetic Studio"

/**
 * The salon's logo — the client's artwork traced to SVG (same files as the
 * website and POS app). Its black lettering turns white on `surface="dark"`
 * (the sidebar); the default suits white and blush surfaces.
 */
export function BrandLogo({ surface = 'light', className }) {
  return (
    <img
      src={surface === 'dark' ? logoOnDark : logo}
      alt={BRAND}
      width="1080"
      height="1080"
      draggable="false"
      className={cn('h-10 w-10 shrink-0 select-none', className)}
    />
  )
}

/**
 * Logo plus a short label beside it ("Admin Panel"). The logo already
 * carries the salon's name, so the label only says where you are.
 */
export function BrandWordmark({ surface = 'light', label = 'Admin Panel', className }) {
  const onDark = surface === 'dark'

  return (
    <span className={cn('flex min-w-0 items-center gap-3', className)}>
      <BrandLogo surface={surface} className="h-12 w-12" />
      <span className="min-w-0 leading-tight">
        <span className={cn('block truncate font-display text-base font-semibold', onDark ? 'text-white' : 'text-gray-900')}>{label}</span>
        <span className={cn('block text-[10px] uppercase tracking-[0.22em]', onDark ? 'text-white/55' : 'text-gray-500')}>Jasmine Aesthetic Studio</span>
      </span>
    </span>
  )
}
