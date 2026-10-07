import { IconBadge } from './IconBadge'
import { cn } from '@/utils/cn'

/**
 * Generic empty/error state — reused for 404, empty search results, empty
 * lists, failed data fetches, etc.
 * @param {import('react').ComponentType} [icon] a lucide-react icon component
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  as: Heading = 'h2',
  className,
}) {
  return (
    <div className={cn('flex flex-col items-center gap-4 px-6 py-24 text-center', className)}>
      {Icon && <IconBadge icon={Icon} size="lg" />}
      <div className="space-y-1">
        <Heading className="text-2xl font-semibold">{title}</Heading>
        {description && <p className="text-neutral-500">{description}</p>}
      </div>
      {action}
    </div>
  )
}
