import { cn } from '@/utils/cn'

/**
 * Trending Nail Bar's mark — an almond nail on a magenta tile. Same artwork
 * as public/favicon.svg and the admin panel / POS app copies, inlined so it
 * scales crisply and costs no extra request.
 */
export function BrandMark({ className, title = "Trending Nail Bar by Layb's" }) {
  return (
    <svg
      viewBox="0 0 64 64"
      role="img"
      aria-label={title}
      className={cn('h-10 w-10 shrink-0', className)}
    >
      <rect width="64" height="64" rx="16" fill="#E6007E" />
      <path
        d="M32 9c8.3 0 13.5 7.2 13.5 17.5V45a9 9 0 0 1-9 9h-9a9 9 0 0 1-9-9V26.5C18.5 16.2 23.7 9 32 9z"
        fill="#FFFFFF"
      />
      <path
        d="M25.5 25c.6-5.2 3-8.6 6.5-9.6"
        fill="none"
        stroke="#FBCFE6"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path d="M18.5 41h27v4a9 9 0 0 1-9 9h-9a9 9 0 0 1-9-9z" fill="#FEDEF3" />
    </svg>
  )
}

/**
 * Brand lockup: mark + serif name over a spaced-out tagline. Used in the
 * Navbar and Footer. Text has no hardcoded color — it inherits from whatever
 * context renders it (Navbar's transparent-white vs solid state), only
 * dimming the tagline via opacity so it adapts to both automatically.
 */
export function Logo({ name, tagline, className }) {
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <BrandMark />
      <div className="text-left leading-tight">
        <p className="font-display text-xl font-semibold tracking-tight">{name}</p>
        {tagline && <p className="text-[10px] tracking-[0.24em] uppercase opacity-70">{tagline}</p>}
      </div>
    </div>
  )
}
