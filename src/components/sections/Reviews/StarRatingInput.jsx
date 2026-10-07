import { useState } from 'react'
import { Star } from 'lucide-react'
import { cn } from '@/utils/cn'

/**
 * Clickable 1-5 star input — unlike the read-only <Rating> display component,
 * this one takes pointer input. Hover previews the value that a click would
 * commit; the committed value stays shown once the pointer leaves.
 * @param {number} value 0–5 (0 = nothing chosen yet)
 * @param {(next:number)=>void} onChange
 */
export function StarRatingInput({ value, onChange, size = 32 }) {
  const [hovered, setHovered] = useState(0)
  const displayValue = hovered || value

  return (
    <div role="radiogroup" aria-label="Rating" className="flex gap-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          role="radio"
          aria-checked={value === star}
          aria-label={`${star} star${star > 1 ? 's' : ''}`}
          onMouseEnter={() => setHovered(star)}
          onMouseLeave={() => setHovered(0)}
          onClick={() => onChange(star)}
          className="p-0.5 transition-transform hover:scale-110"
        >
          <Star
            size={size}
            fill={star <= displayValue ? 'currentColor' : 'none'}
            strokeWidth={1.5}
            className={cn(star <= displayValue ? 'text-primary' : 'text-neutral-300')}
          />
        </button>
      ))}
    </div>
  )
}
