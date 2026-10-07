import { cn } from '@/utils/cn'

/**
 * Centers content and applies the responsive page gutter (24px mobile /
 * 40px tablet / 80px desktop) — use this instead of repeating
 * `mx-auto px-6 md:px-10 xl:px-20` on every section.
 */
export function Container({ as: Tag = 'div', className, children, ...props }) {
  return (
    <Tag className={cn('mx-auto max-w-[1280px] px-6 md:px-10 xl:px-20', className)} {...props}>
      {children}
    </Tag>
  )
}
