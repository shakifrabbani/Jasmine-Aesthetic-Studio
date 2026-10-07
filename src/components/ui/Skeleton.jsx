import { cn } from '@/utils/cn'

/**
 * Loading placeholder. Pass explicit `className` for width/height/shape
 * (e.g. `h-4 w-32` for a text line, `h-12 w-12 rounded-full` for an avatar).
 */
export function Skeleton({ className, ...props }) {
  return (
    <div
      aria-hidden="true"
      className={cn('animate-pulse rounded-lg bg-neutral-200', className)}
      {...props}
    />
  )
}
