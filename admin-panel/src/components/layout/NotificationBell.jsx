import { Bell } from 'lucide-react'
import { Dropdown } from '@/components/ui/Dropdown'
import { EmptyState } from '@/components/ui/EmptyState'
import { cn } from '@/utils/cn'

export function NotificationBell({ notifications = [] }) {
  const unreadCount = notifications.filter((n) => !n.read).length

  return (
    <Dropdown
      align="right"
      trigger={({ toggle }) => (
        <button
          type="button"
          onClick={toggle}
          className="relative rounded-md p-2 text-gray-500 hover:bg-gray-100"
          aria-label="Notifications"
        >
          <Bell size={20} />
          {unreadCount > 0 && (
            <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-medium text-white">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>
      )}
    >
      {() => (
        <div>
          <div className="border-b border-gray-100 px-4 py-3">
            <p className="text-sm font-semibold text-gray-900">Notifications</p>
          </div>
          {notifications.length === 0 ? (
            <EmptyState title="No notifications" description="You're all caught up." className="py-8" />
          ) : (
            <ul className="max-h-80 divide-y divide-gray-100 overflow-y-auto">
              {notifications.map((n) => (
                <li key={n.id} className={cn('px-4 py-3', !n.read && 'bg-primary-tint/40')}>
                  <p className="text-sm font-medium text-gray-900">{n.title}</p>
                  {n.description && <p className="mt-0.5 text-xs text-gray-500">{n.description}</p>}
                  {n.time && <p className="mt-1 text-xs text-gray-400">{n.time}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Dropdown>
  )
}
