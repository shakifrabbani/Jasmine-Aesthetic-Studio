import { Inbox } from 'lucide-react'
import { cn } from '@/utils/cn'

export function EmptyState({ icon: Icon = Inbox, title, description, action, className }) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-2 py-16 text-center', className)}>
      <div className="rounded-full bg-gray-100 p-3 text-gray-400">
        <Icon size={24} />
      </div>
      {title && <p className="text-sm font-medium text-gray-900">{title}</p>}
      {description && <p className="max-w-sm text-sm text-gray-500">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}
