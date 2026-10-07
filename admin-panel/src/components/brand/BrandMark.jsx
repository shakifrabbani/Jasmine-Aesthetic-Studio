import { cn } from '@/utils/cn'

/**
 * Trending Nail Bar's mark — an almond nail on a magenta tile. Same artwork
 * as public/favicon.svg (and the website's / POS app's copies), inlined so it
 * scales crisply and needs no extra request.
 */
export function BrandMark({ className, title = "Trending Nail Bar by Layb's" }) {
  return (
    <svg viewBox="0 0 64 64" role="img" aria-label={title} className={cn('h-9 w-9 shrink-0', className)}>
      <rect width="64" height="64" rx="16" fill="#E6007E" />
      <path d="M32 9c8.3 0 13.5 7.2 13.5 17.5V45a9 9 0 0 1-9 9h-9a9 9 0 0 1-9-9V26.5C18.5 16.2 23.7 9 32 9z" fill="#FFFFFF" />
      <path d="M25.5 25c.6-5.2 3-8.6 6.5-9.6" fill="none" stroke="#FBCFE6" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M18.5 41h27v4a9 9 0 0 1-9 9h-9a9 9 0 0 1-9-9z" fill="#FEDEF3" />
    </svg>
  )
}

/**
 * "Trending Nail Bar / by Layb's" lockup. `tone="light"` for dark surfaces
 * (the sidebar), `tone="dark"` for white ones (login card).
 */
export function BrandWordmark({ tone = 'dark', compact = false, className }) {
  const isLight = tone === 'light'

  return (
    <span className={cn('flex min-w-0 items-center gap-3', className)}>
      <BrandMark />
      {!compact && (
        <span className="min-w-0 leading-tight">
          <span className={cn('block truncate font-display text-lg font-semibold', isLight ? 'text-white' : 'text-gray-900')}>
            Trending <span className="text-primary">Nail Bar</span>
          </span>
          <span className={cn('block text-[11px] uppercase tracking-[0.22em]', isLight ? 'text-white/60' : 'text-gray-500')}>
            by Layb&apos;s
          </span>
        </span>
      )}
    </span>
  )
}
