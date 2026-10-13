import { DashboardLink } from '@/components/dashboard/DashboardLink'
import { ROUTES } from '@/constants/routes'
import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'
import { Badge } from '@/components/ui/Badge'
import { useCalendar } from '@/hooks/useDashboard'
import { formatCurrencyPrecise } from '@/utils/format'
import { cn } from '@/utils/cn'

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
const STATUS_DOT = {
  pending: 'bg-amber-400',
  completed: 'bg-green-500',
  cancelled: 'bg-red-400',
}

const toKey = (year, month, day) =>
  `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`

/**
 * Builds the padded 6-week grid a month view needs. Monday-first, so the
 * offset is shifted from JS's Sunday-first getDay().
 */
function buildGrid(year, month) {
  const first = new Date(year, month - 1, 1)
  const daysInMonth = new Date(year, month, 0).getDate()
  const leadingBlanks = (first.getDay() + 6) % 7

  return [
    ...Array.from({ length: leadingBlanks }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ]
}

export function BookingsCalendar() {
  const today = new Date()
  const [cursor, setCursor] = useState({ year: today.getFullYear(), month: today.getMonth() + 1 })
  const [selectedDay, setSelectedDay] = useState(null)

  const { data, isLoading } = useCalendar(cursor.year, cursor.month)
  const days = data?.days ?? {}

  const grid = useMemo(() => buildGrid(cursor.year, cursor.month), [cursor])

  const monthLabel = new Date(cursor.year, cursor.month - 1).toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric',
  })

  const move = (delta) => {
    setSelectedDay(null)
    setCursor(({ year, month }) => {
      const next = month + delta
      if (next < 1) return { year: year - 1, month: 12 }
      if (next > 12) return { year: year + 1, month: 1 }
      return { year, month: next }
    })
  }

  const selectedBookings = selectedDay ? (days[toKey(cursor.year, cursor.month, selectedDay)] ?? []) : []

  return (
    <Card className="h-full">
      <Card.Header>
        <Card.Title><DashboardLink allBranches to={ROUTES.APPOINTMENTS} className="hover:text-primary-text hover:underline focus-visible:underline">Bookings Calendar</DashboardLink></Card.Title>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => move(-1)}
            className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100"
            aria-label="Previous month"
          >
            <ChevronLeft size={16} />
          </button>
          <span className="min-w-[7.5rem] text-center text-sm font-medium text-gray-700">
            {monthLabel}
          </span>
          <button
            type="button"
            onClick={() => move(1)}
            className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100"
            aria-label="Next month"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </Card.Header>

      <Card.Body>
        {isLoading ? (
          <Skeleton className="h-[260px] w-full" />
        ) : (
          <>
            <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-gray-400">
              {WEEKDAYS.map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            <div className="mt-1 grid grid-cols-7 gap-1">
              {grid.map((day, i) => {
                if (day === null) return <div key={`blank-${i}`} />

                const dayBookings = days[toKey(cursor.year, cursor.month, day)] ?? []
                const isToday =
                  day === today.getDate() &&
                  cursor.month === today.getMonth() + 1 &&
                  cursor.year === today.getFullYear()

                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setSelectedDay(selectedDay === day ? null : day)}
                    className={cn(
                      // Fixed height rather than aspect-square: the card spans
                      // the full page width, where square cells become ~150px
                      // tall and leave the month looking empty.
                      'flex h-14 flex-col items-center justify-center gap-1 rounded-lg text-sm transition-colors',
                      selectedDay === day
                        ? 'bg-primary text-white'
                        : isToday
                          ? 'bg-primary-tint font-semibold text-primary-hover'
                          : 'text-gray-700 hover:bg-gray-100',
                    )}
                  >
                    {day}
                    <span className="flex h-1.5 items-center gap-0.5">
                      {dayBookings.slice(0, 3).map((b, idx) => (
                        <span
                          key={idx}
                          className={cn(
                            'h-1.5 w-1.5 rounded-full',
                            selectedDay === day ? 'bg-white/80' : STATUS_DOT[b.status],
                          )}
                        />
                      ))}
                    </span>
                  </button>
                )
              })}
            </div>

            {selectedDay && (
              <div className="mt-4 border-t border-gray-100 pt-3">
                {selectedBookings.length === 0 ? (
                  <p className="flex items-center gap-2 text-sm text-gray-500">
                    <CalendarDays size={16} />
                    No bookings on {selectedDay} {monthLabel}
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {selectedBookings.map((booking) => (
                      <li
                        key={booking.uuid}
                        className="flex items-center justify-between gap-3 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-gray-900">
                            {booking.customer?.name ?? '—'}
                          </p>
                          <p className="truncate text-xs text-gray-500">
                            {booking.service?.name} ·{' '}
                            {new Date(booking.scheduled_at).toLocaleTimeString('en-GB', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="text-xs text-gray-500">
                            {formatCurrencyPrecise(booking.price)}
                          </span>
                          <Badge
                            variant={
                              booking.status === 'completed'
                                ? 'success'
                                : booking.status === 'cancelled'
                                  ? 'danger'
                                  : 'warning'
                            }
                          >
                            {booking.status}
                          </Badge>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </>
        )}
      </Card.Body>
    </Card>
  )
}
