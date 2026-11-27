import { Star } from 'lucide-react'
import { cn } from '@/utils/cn'

/**
 * 5-star rating display with partial-fill support (e.g. 4.8 renders the
 * 5th star ~80% gold) via a clipped gold overlay on top of a gray base row.
 * @param {number} value 0–5, fractional allowed
 * @param {number} [size] icon size in px
 */
export function Rating({ value, size = 16, className }) {
  const percentage = (Math.max(0, Math.min(5, value)) / 5) * 100

  return (
    <span
      role="img"
      aria-label={`${value} out of 5 stars`}
      className={cn('relative inline-flex', className)}
    >
      <span className="flex gap-0.5 text-neutral-200">
        {Array.from({ length: 5 }).map((_, index) => (
          <Star key={index} size={size} fill="currentColor" strokeWidth={0} />
        ))}
      </span>
      <span
        className="text-brand-champagne absolute inset-0 flex gap-0.5 overflow-hidden"
        style={{ width: `${percentage}%` }}
      >
        {Array.from({ length: 5 }).map((_, index) => (
          <Star key={index} size={size} fill="currentColor" strokeWidth={0} className="shrink-0" />
        ))}
      </span>
    </span>
  )
}
