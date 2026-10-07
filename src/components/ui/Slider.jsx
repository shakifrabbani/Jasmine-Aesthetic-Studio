import { Children, useCallback, useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/utils/cn'

const GAP = {
  sm: 'gap-4',
  md: 'gap-6',
  lg: 'gap-8',
}

// Percentage-of-track widths (not fixed px) so the visible card count scales
// with the actual container width at every breakpoint instead of being
// tuned for one screen size. Each step's subtracted gap is (n-1) * 2rem to
// match GAP.lg — keep in sync if a caller passes a different `gap`.
// 1 card (peek) -> 2 -> 3 -> 4 from base up through lg+.
export const SLIDER_4UP_ITEM_CLASS =
  'w-[85%] sm:w-[calc((100%-2rem)/2)] md:w-[calc((100%-4rem)/3)] lg:w-[calc((100%-6rem)/4)]'

/**
 * Single-row horizontal card slider — all items stay on one line and scroll
 * via the left/right arrow buttons (or native touch/trackpad swipe). Each
 * child is wrapped so callers don't need to add scroll-snap classes
 * themselves; give children a fixed width via `itemClassName`.
 * @param {'sm'|'md'|'lg'} [gap]
 * @param {string} [itemClassName] width/shrink classes applied to each item, e.g. SLIDER_4UP_ITEM_CLASS
 */
export function Slider({ children, gap = 'lg', itemClassName, className, ariaLabel }) {
  const items = Children.toArray(children)
  const trackRef = useRef(null)
  const [canScrollPrev, setCanScrollPrev] = useState(false)
  const [canScrollNext, setCanScrollNext] = useState(false)

  const updateScrollState = useCallback(() => {
    const el = trackRef.current
    if (!el) return
    setCanScrollPrev(el.scrollLeft > 8)
    setCanScrollNext(el.scrollLeft < el.scrollWidth - el.clientWidth - 8)
  }, [])

  useEffect(() => {
    updateScrollState()
    const el = trackRef.current
    if (!el) return undefined

    el.addEventListener('scroll', updateScrollState, { passive: true })
    window.addEventListener('resize', updateScrollState)
    return () => {
      el.removeEventListener('scroll', updateScrollState)
      window.removeEventListener('resize', updateScrollState)
    }
    // Re-measure whenever the item count changes (e.g. data finishes loading).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [updateScrollState, items.length])

  function scrollByDirection(direction) {
    const el = trackRef.current
    if (!el) return
    el.scrollBy({ left: el.clientWidth * 0.9 * direction, behavior: 'smooth' })
  }

  return (
    <div className={cn('relative', className)}>
      <SliderArrow direction="prev" onClick={() => scrollByDirection(-1)} disabled={!canScrollPrev} />

      <div
        ref={trackRef}
        role="group"
        aria-label={ariaLabel}
        className={cn('scrollbar-hide flex snap-x snap-mandatory overflow-x-auto scroll-smooth pb-1', GAP[gap])}
      >
        {items.map((child, index) => (
          <div key={child.key ?? index} className={cn('shrink-0 snap-start', itemClassName)}>
            {child}
          </div>
        ))}
      </div>

      <SliderArrow direction="next" onClick={() => scrollByDirection(1)} disabled={!canScrollNext} />
    </div>
  )
}

function SliderArrow({ direction, onClick, disabled }) {
  const isPrev = direction === 'prev'

  return (
    <motion.button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={isPrev ? 'Scroll left' : 'Scroll right'}
      initial={false}
      animate={{ opacity: disabled ? 0 : 1 }}
      whileHover={disabled ? undefined : { scale: 1.08 }}
      whileTap={disabled ? undefined : { scale: 0.94 }}
      transition={{ duration: 0.2 }}
      className={cn(
        'shadow-soft absolute top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white text-black transition-shadow sm:flex',
        'hover:shadow-soft-lg disabled:pointer-events-none',
        isPrev ? '-left-5' : '-right-5',
      )}
    >
      {isPrev ? <ChevronLeft size={20} /> : <ChevronRight size={20} />}
    </motion.button>
  )
}
