import { BellRing, CalendarSearch, Check } from 'lucide-react'
import { formatDayLabel, formatTime, localDateIso } from '../../lib/format'
import { Button } from '../ui/Button'

/**
 * Booking requests still waiting to be confirmed on days other than the one
 * on screen: the website books ahead (tomorrow, next week), and the
 * appointment book shows one day at a time, so a request for another day
 * would otherwise go unseen until someone opened that day. Each can be
 * confirmed here, or its day opened.
 *
 * `rows`: { uuid, scheduled_at, name, detail }.
 */
export function WaitingRequests({ rows, onOpenDay, onConfirm, busyUuid }) {
  if (rows.length === 0) return null
  return (
    <section className="mb-4 rounded-2xl border border-warning/40 bg-warning-tint/60 px-5 py-4" aria-label="Requests waiting on other days">
      <p className="flex items-center gap-2 text-sm font-semibold text-warning">
        <BellRing size={16} />
        {rows.length} request{rows.length === 1 ? '' : 's'} waiting to be confirmed on other days
      </p>
      <ul className="scrollbar-thin mt-3 max-h-56 space-y-2 overflow-y-auto pr-1">
        {rows.map((row) => {
          const day = localDateIso(new Date(row.scheduled_at))
          return (
            <li key={row.uuid} className="flex items-center gap-4 rounded-xl bg-white px-4 py-2.5 shadow-soft">
              <div className="w-32 shrink-0">
                <p className="text-sm font-bold">{formatDayLabel(day)}</p>
                <p className="text-xs text-neutral-500">{formatTime(row.scheduled_at)}</p>
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{row.name}</p>
                {row.detail && <p className="truncate text-xs text-neutral-500">{row.detail}</p>}
              </div>
              <Button size="sm" variant="soft" icon={Check} isLoading={busyUuid === row.uuid} onClick={() => onConfirm(row)}>
                Confirm
              </Button>
              <Button size="sm" variant="outline" icon={CalendarSearch} onClick={() => onOpenDay(day)}>
                Open day
              </Button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
