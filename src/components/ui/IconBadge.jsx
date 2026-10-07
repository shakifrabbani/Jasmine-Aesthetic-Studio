import { cn } from '@/utils/cn'

const SIZE_CLASSES = {
  sm: 'h-11 w-11',
  md: 'h-14 w-14',
  lg: 'h-16 w-16',
}

const ICON_PX = { sm: 18, md: 26, lg: 28 }

/**
 * Circular icon badge in the tinted-gold brand palette — the "icon in a
 * soft circle" treatment reused across cards, empty states, and contact info.
 * @param {import('react').ComponentType} icon
 * @param {'sm'|'md'|'lg'} [size]
 * @param {number} [strokeWidth]
 */
export function IconBadge({ icon: Icon, size = 'md', strokeWidth, className }) {
  return (
    <span
      className={cn(
        'bg-primary-tint text-primary inline-flex shrink-0 items-center justify-center rounded-full',
        SIZE_CLASSES[size],
        className,
      )}
    >
      <Icon size={ICON_PX[size]} strokeWidth={strokeWidth} />
    </span>
  )
}
