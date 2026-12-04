import { useEffect, useState } from 'react'
import { Clock } from 'lucide-react'
import { SyncStatus } from './SyncStatus'

/** Page title on the left; live clock and connection / sync state on the right. */
export function TopBar({ title, subtitle, actions }) {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const tick = setInterval(() => setNow(new Date()), 15000)
    return () => clearInterval(tick)
  }, [])

  return (
    <header className="flex min-h-[76px] shrink-0 items-center justify-between gap-6 border-b border-border bg-white px-8 py-3 max-[1199px]:gap-3 max-[1199px]:px-5">
      <div className="min-w-0">
        <h1 className="truncate font-display text-2xl font-semibold tracking-wide text-primary-text">{title}</h1>
        {subtitle && <p className="truncate text-sm text-neutral-500">{subtitle}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-3">
        {actions}
        <SyncStatus />
        <span className="flex items-center gap-2 rounded-full bg-neutral-100 px-3.5 py-1.5 text-sm font-medium text-neutral-600 max-[1199px]:hidden">
          <Clock size={15} />
          {now.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })} ·{' '}
          {now.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true })}
        </span>
      </div>
    </header>
  )
}
