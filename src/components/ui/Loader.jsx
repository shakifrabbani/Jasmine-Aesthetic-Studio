import { Loader2 } from 'lucide-react'
import { cn } from '@/utils/cn'

const SIZE_PX = { sm: 16, md: 24, lg: 32 }

/**
 * Spinning indicator for in-progress async work (button loading state,
 * page-level fetch, etc).
 * @param {'sm'|'md'|'lg'} size
 */
export function Loader({ size = 'md', className, label = 'Loading' }) {
  return (
    <Loader2
      size={SIZE_PX[size]}
      role="status"
      aria-label={label}
      className={cn('text-primary animate-spin', className)}
    />
  )
}
