import { useEffect, useState } from 'react'
import { Clock, WifiOff } from 'lucide-react'

/** Page title on the left; live clock and connection state on the right. */
export function TopBar({ title, subtitle, actions }) {
  const [now, setNow] = useState(() => new Date())
  const [online, setOnline] = useState(() => navigator.onLine)

  useEffect(() => {
    const tick = setInterval(() => setNow(new Date()), 15000)
    const up = () => setOnline(true)
    const down = () => setOnline(false)
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    return () => {
      clearInterval(tick)
      window.removeEventListener('online', up)
      window.removeEventListener('offline', down)
    }
  }, [])

  return (
    <header className="flex min-h-[76px] shrink-0 items-center justify-between gap-6 border-b border-neutral-200/80 bg-white px-8 py-3">
      <div className="min-w-0">
        <h1 className="truncate font-display text-2xl font-semibold text-neutral-900">{title}</h1>
        {subtitle && <p className="truncate text-sm text-neutral-500">{subtitle}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-3">
        {actions}
        {!online && (
          <span className="flex items-center gap-1.5 rounded-full bg-error-tint px-3 py-1.5 text-xs font-semibold text-error">
            <WifiOff size={14} /> Offline
          </span>
        )}
        <span className="flex items-center gap-2 rounded-full bg-neutral-100 px-3.5 py-1.5 text-sm font-medium text-neutral-600">
          <Clock size={15} />
          {now.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })} ·{' '}
          {now.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true })}
        </span>
      </div>
    </header>
  )
}
