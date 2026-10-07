import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { useAppointmentsCalendar, useRescheduleAppointment } from '@/hooks/useAppointments'
import { useToast } from '@/hooks/useToast'
import { formatCurrencyPrecise } from '@/utils/format'
import { cn } from '@/utils/cn'

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
const STATUS_DOT = { pending: 'bg-amber-400', approved: 'bg-blue-400', completed: 'bg-green-500', cancelled: 'bg-gray-400', rejected: 'bg-red-400', no_show: 'bg-red-600' }
const STATUS_VARIANT = { pending: 'warning', approved: 'info', completed: 'success', cancelled: 'default', rejected: 'danger', no_show: 'danger' }
const VIEWS = ['Month', 'Week', 'Day', 'Agenda']

const toKey = (date) => date.toISOString().slice(0, 10)
const startOfWeek = (date) => {
  const d = new Date(date)
  const day = (d.getDay() + 6) % 7 // 0 = Monday
  d.setDate(d.getDate() - day)
  d.setHours(0, 0, 0, 0)
  return d
}
const addDays = (date, n) => {
  const d = new Date(date)
  d.setDate(d.getDate() + n)
  return d
}

function buildGrid(year, month) {
  const first = new Date(year, month - 1, 1)
  const daysInMonth = new Date(year, month, 0).getDate()
  const leadingBlanks = (first.getDay() + 6) % 7
  return [...Array.from({ length: leadingBlanks }, () => null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)]
}

/** Merges one or two months' `days` maps — a week/day view can straddle a month boundary. */
function useDaysForRange(anchor, spanDays) {
  const start = spanDays === 1 ? anchor : startOfWeek(anchor)
  const end = addDays(start, spanDays - 1)
  const startMonth = { year: start.getFullYear(), month: start.getMonth() + 1 }
  const endMonth = { year: end.getFullYear(), month: end.getMonth() + 1 }
  const spansTwoMonths = startMonth.year !== endMonth.year || startMonth.month !== endMonth.month

  const first = useAppointmentsCalendar(startMonth.year, startMonth.month)
  const second = useAppointmentsCalendar(spansTwoMonths ? endMonth.year : startMonth.year, spansTwoMonths ? endMonth.month : startMonth.month)

  const isLoading = first.isLoading || (spansTwoMonths && second.isLoading)
  const days = { ...(first.data?.days ?? {}), ...(spansTwoMonths ? (second.data?.days ?? {}) : {}) }

  return { start, end, days, isLoading }
}

function AppointmentChip({ appointment, draggable, onDragStart, onClick }) {
  return (
    <button
      type="button"
      draggable={draggable}
      onDragStart={onDragStart}
      onClick={onClick}
      className="flex w-full items-center justify-between gap-2 rounded-md border border-gray-100 bg-white px-2 py-1.5 text-left text-xs shadow-sm hover:border-primary/40"
    >
      <div className="min-w-0">
        <p className="truncate font-medium text-gray-900">{appointment.customer?.name ?? '—'}</p>
        <p className="truncate text-gray-400">
          {appointment.service?.name} · {new Date(appointment.scheduled_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
        </p>
      </div>
      <Badge variant={STATUS_VARIANT[appointment.status]} className="shrink-0">{appointment.status}</Badge>
    </button>
  )
}

export function AppointmentsCalendar({ onBookDay, onSelectAppointment }) {
  const [viewMode, setViewMode] = useState('Month')
  const today = new Date()
  const [cursor, setCursor] = useState({ year: today.getFullYear(), month: today.getMonth() + 1 })
  const [anchorDate, setAnchorDate] = useState(new Date(today.getFullYear(), today.getMonth(), today.getDate()))
  const [selectedDay, setSelectedDay] = useState(null)
  const [dragUuid, setDragUuid] = useState(null)
  const toast = useToast()
  const reschedule = useRescheduleAppointment()

  const monthLabel = new Date(cursor.year, cursor.month - 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })

  const moveMonth = (delta) => {
    setSelectedDay(null)
    setCursor(({ year, month }) => {
      const next = month + delta
      if (next < 1) return { year: year - 1, month: 12 }
      if (next > 12) return { year: year + 1, month: 1 }
      return { year, month: next }
    })
  }

  const moveAnchor = (deltaDays) => setAnchorDate((d) => addDays(d, deltaDays))

  const rescheduleToDay = (uuid, appointmentsByDay, targetDateKey) => {
    const source = Object.values(appointmentsByDay).flat().find((a) => a.uuid === uuid)
    if (!source) return
    const time = new Date(source.scheduled_at).toTimeString().slice(0, 8)
    reschedule.mutate(
      { uuid, scheduledAt: `${targetDateKey} ${time}` },
      {
        onSuccess: () => toast.success('Appointment rescheduled'),
        onError: (error) => toast.error('Reschedule failed', error.response?.data?.errors?.scheduled_at?.[0] ?? 'That slot is not available.'),
      },
    )
    setDragUuid(null)
  }

  return (
    <Card>
      <Card.Header className="flex-wrap gap-2">
        <Card.Title>Calendar</Card.Title>
        <div className="flex items-center gap-3">
          <div className="flex rounded-lg border border-gray-200 p-0.5 text-xs">
            {VIEWS.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setViewMode(v)}
                className={cn('rounded-md px-2.5 py-1 font-medium transition-colors', viewMode === v ? 'bg-primary text-white' : 'text-gray-600 hover:bg-gray-100')}
              >
                {v}
              </button>
            ))}
          </div>
          {viewMode === 'Month' ? (
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => moveMonth(-1)} className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100" aria-label="Previous month"><ChevronLeft size={16} /></button>
              <span className="min-w-[7.5rem] text-center text-sm font-medium text-gray-700">{monthLabel}</span>
              <button type="button" onClick={() => moveMonth(1)} className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100" aria-label="Next month"><ChevronRight size={16} /></button>
            </div>
          ) : (
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => moveAnchor(viewMode === 'Day' ? -1 : -7)} className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100" aria-label="Previous"><ChevronLeft size={16} /></button>
              <span className="min-w-[9rem] text-center text-sm font-medium text-gray-700">
                {viewMode === 'Day' ? anchorDate.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) : anchorDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
              </span>
              <button type="button" onClick={() => moveAnchor(viewMode === 'Day' ? 1 : 7)} className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100" aria-label="Next"><ChevronRight size={16} /></button>
            </div>
          )}
        </div>
      </Card.Header>
      <Card.Body>
        {viewMode === 'Month' && (
          <MonthView
            year={cursor.year}
            month={cursor.month}
            today={today}
            selectedDay={selectedDay}
            setSelectedDay={setSelectedDay}
            onBookDay={onBookDay}
            onSelectAppointment={onSelectAppointment}
            dragUuid={dragUuid}
            setDragUuid={setDragUuid}
            rescheduleToDay={rescheduleToDay}
          />
        )}
        {viewMode === 'Week' && (
          <WeekView anchorDate={anchorDate} onSelectAppointment={onSelectAppointment} onBookDay={onBookDay} dragUuid={dragUuid} setDragUuid={setDragUuid} rescheduleToDay={rescheduleToDay} />
        )}
        {viewMode === 'Day' && <DayView anchorDate={anchorDate} onSelectAppointment={onSelectAppointment} onBookDay={onBookDay} />}
        {viewMode === 'Agenda' && <AgendaView anchorDate={anchorDate} onSelectAppointment={onSelectAppointment} />}
      </Card.Body>
    </Card>
  )
}

function MonthView({ year, month, today, selectedDay, setSelectedDay, onBookDay, onSelectAppointment, dragUuid, setDragUuid, rescheduleToDay }) {
  const { data, isLoading } = useAppointmentsCalendar(year, month)
  const days = data?.days ?? {}
  const grid = useMemo(() => buildGrid(year, month), [year, month])
  const monthLabel = new Date(year, month - 1).toLocaleDateString('en-GB', { month: 'long' })

  const keyFor = (day) => `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  const selectedKey = selectedDay ? keyFor(selectedDay) : null
  const selectedAppointments = selectedKey ? (days[selectedKey] ?? []) : []

  if (isLoading) return <Skeleton className="h-[300px] w-full" />

  return (
    <>
      <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-gray-400">
        {WEEKDAYS.map((d) => <div key={d} className="py-1">{d}</div>)}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {grid.map((day, i) => {
          if (day === null) return <div key={`b-${i}`} />
          const key = keyFor(day)
          const dayAppointments = days[key] ?? []
          const isToday = day === today.getDate() && month === today.getMonth() + 1 && year === today.getFullYear()

          return (
            <button
              key={day}
              type="button"
              onClick={() => setSelectedDay(selectedDay === day ? null : day)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                if (dragUuid) rescheduleToDay(dragUuid, days, key)
              }}
              className={cn(
                'flex h-14 flex-col items-center justify-center gap-1 rounded-lg text-sm transition-colors',
                selectedDay === day ? 'bg-primary text-white' : isToday ? 'bg-primary-tint font-semibold text-primary-hover' : 'text-gray-700 hover:bg-gray-100',
              )}
            >
              {day}
              <span className="flex h-1.5 items-center gap-0.5">
                {dayAppointments.slice(0, 3).map((a, idx) => (
                  <span key={idx} className={cn('h-1.5 w-1.5 rounded-full', selectedDay === day ? 'bg-white/80' : STATUS_DOT[a.status])} />
                ))}
              </span>
            </button>
          )
        })}
      </div>

      {selectedDay && (
        <div className="mt-4 border-t border-gray-100 pt-3">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-medium text-gray-700">{selectedDay} {monthLabel}</p>
            <Button size="sm" variant="outline" leadingIcon={Plus} onClick={() => onBookDay(selectedKey)}>Book</Button>
          </div>
          {selectedAppointments.length === 0 ? (
            <p className="text-sm text-gray-500">No appointments on this day. Drag a chip here from another day to move it.</p>
          ) : (
            <ul className="space-y-2">
              {selectedAppointments.map((a) => (
                <li key={a.uuid} draggable onDragStart={() => setDragUuid(a.uuid)}>
                  <AppointmentChip appointment={a} draggable onClick={() => onSelectAppointment(a)} />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </>
  )
}

function WeekView({ anchorDate, onSelectAppointment, onBookDay, dragUuid, setDragUuid, rescheduleToDay }) {
  const { start, days, isLoading } = useDaysForRange(anchorDate, 7)

  if (isLoading) return <Skeleton className="h-[400px] w-full" />

  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(start, i))

  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-7">
      {weekDays.map((date) => {
        const key = toKey(date)
        const dayAppointments = days[key] ?? []
        const isToday = toKey(new Date()) === key

        return (
          <div
            key={key}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              if (dragUuid) rescheduleToDay(dragUuid, days, key)
            }}
            className={cn('min-h-[10rem] rounded-lg border p-2', isToday ? 'border-primary/40 bg-primary-tint/30' : 'border-gray-100')}
          >
            <div className="mb-2 flex items-center justify-between">
              <span className={cn('text-xs font-semibold', isToday ? 'text-primary-hover' : 'text-gray-600')}>
                {date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' })}
              </span>
              <button type="button" onClick={() => onBookDay(key)} className="rounded p-0.5 text-gray-400 hover:bg-gray-100 hover:text-primary" aria-label="Book on this day">
                <Plus size={13} />
              </button>
            </div>
            <div className="space-y-1.5">
              {dayAppointments.map((a) => (
                <div key={a.uuid} draggable onDragStart={() => setDragUuid(a.uuid)}>
                  <AppointmentChip appointment={a} draggable onClick={() => onSelectAppointment(a)} />
                </div>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function DayView({ anchorDate, onSelectAppointment, onBookDay }) {
  const { days, isLoading } = useDaysForRange(anchorDate, 1)
  const key = toKey(anchorDate)
  const dayAppointments = (days[key] ?? []).slice().sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at))

  if (isLoading) return <Skeleton className="h-[300px] w-full" />

  return (
    <div>
      <div className="mb-3 flex justify-end">
        <Button size="sm" variant="outline" leadingIcon={Plus} onClick={() => onBookDay(key)}>Book this day</Button>
      </div>
      {dayAppointments.length === 0 ? (
        <p className="py-8 text-center text-sm text-gray-500">No appointments on this day.</p>
      ) : (
        <ul className="space-y-2">
          {dayAppointments.map((a) => (
            <li key={a.uuid} className="flex items-center justify-between gap-3 rounded-lg border border-gray-100 p-3">
              <button type="button" onClick={() => onSelectAppointment(a)} className="flex flex-1 items-center justify-between gap-3 text-left">
                <div className="min-w-0">
                  <p className="font-medium text-gray-900">{a.customer?.name ?? '—'}</p>
                  <p className="text-xs text-gray-500">
                    {a.service?.name} · {a.staff?.name ?? 'Unassigned'} ·{' '}
                    {new Date(a.scheduled_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-xs text-gray-500">{formatCurrencyPrecise(a.price)}</span>
                  <Badge variant={STATUS_VARIANT[a.status]}>{a.status}</Badge>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function AgendaView({ anchorDate, onSelectAppointment }) {
  const { days, isLoading } = useDaysForRange(anchorDate, 14)

  if (isLoading) return <Skeleton className="h-[300px] w-full" />

  const sortedDays = Object.keys(days)
    .filter((key) => days[key]?.length)
    .sort()

  return sortedDays.length === 0 ? (
    <p className="py-8 text-center text-sm text-gray-500">No appointments in the next two weeks.</p>
  ) : (
    <div className="max-h-[28rem] space-y-4 overflow-y-auto">
      {sortedDays.map((key) => (
        <div key={key}>
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-gray-400">
            {new Date(key).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
          <ul className="space-y-1.5">
            {days[key]
              .slice()
              .sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at))
              .map((a) => (
                <li key={a.uuid}>
                  <AppointmentChip appointment={a} onClick={() => onSelectAppointment(a)} />
                </li>
              ))}
          </ul>
        </div>
      ))}
    </div>
  )
}
