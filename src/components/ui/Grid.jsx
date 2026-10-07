import { cn } from '@/utils/cn'

// Fixed lookup tables (not string interpolation) so Tailwind's build-time
// scanner can see every class name literally.
const COLS = {
  1: 'grid-cols-1',
  2: 'grid-cols-1 sm:grid-cols-2',
  3: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
  4: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4',
  5: 'grid-cols-2 md:grid-cols-3 xl:grid-cols-5',
  6: 'grid-cols-2 md:grid-cols-3 xl:grid-cols-6',
}

const GAP = {
  sm: 'gap-4',
  md: 'gap-6',
  lg: 'gap-8',
}

/**
 * Responsive grid built on the 8pt spacing scale.
 * @param {1|2|3|4|5|6} cols number of columns at the widest breakpoint
 * @param {'sm'|'md'|'lg'} gap
 */
export function Grid({ cols = 3, gap = 'md', className, children, ...props }) {
  return (
    <div className={cn('grid', COLS[cols], GAP[gap], className)} {...props}>
      {children}
    </div>
  )
}
