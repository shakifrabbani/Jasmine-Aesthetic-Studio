import { useMemo, useState } from 'react'
import { Ban, CalendarPlus, Check, CheckCheck, CreditCard, RefreshCw, UserX } from 'lucide-react'
import { posApi } from '../api/posApi'
import { apiErrorMessage } from '../api/client'
import { usePolling } from '../hooks/usePolling'
import { useSession } from '../providers/SessionContext'
import { formatDayLabel, formatMoney, formatTime, localDateIso } from '../lib/format'
import { TopBar } from '../components/layout/TopBar'
import { DayPicker } from '../components/ui/DayPicker'
import { Button } from '../components/ui/Button'
import { Badge, EmptyState, ErrorBanner, Modal, Segmented, Spinner } from '../components/ui/Feedback'
import { BookAppointmentModal } from '../components/appointments/BookAppointmentModal'
import { CheckoutAppointmentModal } from '../components/appointments/CheckoutAppointmentModal'
import { WaitingRequests } from '../components/appointments/WaitingRequests'
import { waitingElsewhere } from '../lib/waiting'
import { ReceiptView } from '../components/receipt/ReceiptView'

const STATUS = {
  pending: { label: 'Pending', tone: 'amber' },
  approved: { label: 'Confirmed', tone: 'blue' },
  completed: { label: 'Completed', tone: 'green' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
  rejected: { label: 'Rejected', tone: 'neutral' },
  no_show: { label: 'No-show', tone: 'red' },
}

const FILTERS = [
  { value: 'open', label: 'Upcoming' },
  { value: 'all', label: 'All' },
  { value: 'completed', label: 'Completed' },
  { value: 'closed', label: 'Cancelled / no-show' },
]

/**
 * This branch's appointment book for a day — including website requests
 * waiting to be confirmed. Confirm, check out (take payment + receipt),
 * cancel or mark no-show; book new phone/walk-in appointments. Requests
 * waiting on any other day from today on are listed above the day, so a
 * website booking for next week is seen the moment it arrives.
 */
export function AppointmentsScreen({ prefs }) {
  const { settings, branch, user } = useSession()
  const currency = settings?.currency ?? 'PKR'
  const [date, setDate] = useState(localDateIso())
  const [filter, setFilter] = useState('open')
  const [bookingOpen, setBookingOpen] = useState(false)
  const [checkoutTarget, setCheckoutTarget] = useState(null)
  const [cancelTarget, setCancelTarget] = useState(null)
  const [receipt, setReceipt] = useState(null)
  const [busyUuid, setBusyUuid] = useState(null)
  const [actionError, setActionError] = useState(null)

  const { data, error, isLoading, reload } = usePolling(
    (options) => posApi.appointments(branch?.uuid, { date_from: date, date_to: date }, options),
    [user?.uuid, branch?.uuid, date],
    30000,
  )

  // Every request still waiting, from today on: the website books days ahead.
  const waiting = usePolling(
    (options) => posApi.appointments(branch?.uuid, { date_from: localDateIso(), 'filter[status]': 'pending' }, options),
    [user?.uuid, branch?.uuid],
    30000,
  )

  const rows = useMemo(() => {
    const list = data ?? []
    if (filter === 'open') return list.filter((a) => ['pending', 'approved'].includes(a.status))
    if (filter === 'completed') return list.filter((a) => a.status === 'completed')
    if (filter === 'closed') return list.filter((a) => ['cancelled', 'rejected', 'no_show'].includes(a.status))
    return list
  }, [data, filter])

  const pendingCount = (waiting.data ?? []).length

  const act = async (appointment, action, payload) => {
    setActionError(null)
    setBusyUuid(appointment.uuid)
    try {
      await posApi.appointmentAction(appointment.uuid, action, payload)
      await Promise.all([reload(), waiting.reload()])
    } catch (err) {
      setActionError(apiErrorMessage(err))
    } finally {
      setBusyUuid(null)
    }
  }

  if (receipt) {
    return (
      <div className="flex h-full flex-1 flex-col">
        <TopBar title="Appointment checked out" subtitle="Print the receipt for the client." />
        <ReceiptView
          invoice={receipt.invoice}
          tendered={receipt.tendered}
          autoPrint={prefs.autoPrint}
          paperWidth={prefs.paperWidth}
          doneLabel="Back to appointments"
          onDone={() => {
            setReceipt(null)
            reload()
          }}
        />
      </div>
    )
  }

  return (
    <div className="flex h-full flex-1 flex-col">
      <TopBar
        title="Appointments"
        subtitle={pendingCount > 0 ? `${pendingCount} request${pendingCount === 1 ? '' : 's'} waiting to be confirmed` : `${formatDayLabel(date)} at ${branch?.name ?? 'your branch'}`}
        actions={
          <>
            <DayPicker value={date} onChange={setDate} />
            <Button variant="outline" icon={RefreshCw} isLoading={isLoading} onClick={reload}>Refresh</Button>
            <Button icon={CalendarPlus} onClick={() => setBookingOpen(true)}>
              Book
            </Button>
          </>
        }
      />

      <div className="flex flex-1 flex-col overflow-hidden px-8 py-6">
        <div className="mb-4 flex items-center justify-between gap-4">
          <div className="w-[34rem]">
            <Segmented options={FILTERS} value={filter} onChange={setFilter} />
          </div>
          <p className="text-sm text-neutral-500">{(data ?? []).length} booked</p>
        </div>

        {actionError && (
          <div className="mb-3">
            <ErrorBanner>{actionError}</ErrorBanner>
          </div>
        )}

        <WaitingRequests
          rows={waitingElsewhere(waiting.data ?? [], date).map((a) => ({
            uuid: a.uuid,
            scheduled_at: a.scheduled_at,
            name: a.customer?.name ?? 'Unknown client',
            detail: [a.service?.name, a.staff?.name, a.customer?.phone && a.customer.phone !== '0000000000' ? a.customer.phone : null].filter(Boolean).join(' · '),
            appointment: a,
          }))}
          busyUuid={busyUuid}
          onConfirm={(row) => act(row.appointment, 'approve')}
          onOpenDay={(day) => {
            setFilter('open')
            setDate(day)
          }}
        />

        <div className="scrollbar-thin flex-1 overflow-y-auto">
          {error ? (
            <ErrorBanner onRetry={reload}>{apiErrorMessage(error)}</ErrorBanner>
          ) : isLoading && !data ? (
            <Spinner label="Loading appointments…" />
          ) : rows.length === 0 ? (
            <EmptyState
              title={filter === 'open' ? 'Nothing upcoming' : 'No appointments here'}
              description={`No ${filter === 'all' ? '' : FILTERS.find((f) => f.value === filter)?.label.toLowerCase() + ' '}appointments for ${formatDayLabel(date).toLowerCase()}.`}
              action={
                <Button variant="soft" icon={CalendarPlus} onClick={() => setBookingOpen(true)}>
                  Book an appointment
                </Button>
              }
            />
          ) : (
            <div className="space-y-2.5">
              {rows.map((a) => {
                const status = STATUS[a.status] ?? { label: a.status, tone: 'neutral' }
                const isOpen = ['pending', 'approved'].includes(a.status)
                const busy = busyUuid === a.uuid

                return (
                  <div key={a.uuid} className={`flex items-center gap-5 rounded-2xl border bg-white px-5 py-4 shadow-soft ${a.status === 'pending' ? 'border-warning/40' : 'border-neutral-200/80'}`}>
                    <div className="w-20 shrink-0 text-center">
                      <p className="text-lg font-bold">{formatTime(a.scheduled_at)}</p>
                      {a.ends_at && <p className="text-[11px] text-neutral-400">to {formatTime(a.ends_at)}</p>}
                    </div>
                    <div className="h-12 w-px bg-neutral-200" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{a.customer?.name ?? 'Unknown client'}</p>
                      <p className="truncate text-sm text-neutral-500">
                        {a.service?.name} · {a.staff?.name ?? 'Any nail tech'}
                        {a.customer?.phone && a.customer.phone !== '0000000000' ? ` · ${a.customer.phone}` : ''}
                      </p>
                      {a.notes && <p className="mt-0.5 truncate text-xs text-neutral-400">{a.notes}</p>}
                    </div>
                    <div className="w-28 shrink-0 text-right">
                      <p className="font-semibold">{formatMoney(a.price, currency)}</p>
                      <Badge tone={status.tone} className="mt-1">
                        {status.label}
                      </Badge>
                    </div>
                    <div className="flex shrink-0 items-center justify-end gap-2">
                      {a.status === 'pending' && (
                        <Button size="sm" variant="soft" icon={Check} isLoading={busy} onClick={() => act(a, 'approve')}>
                          Confirm
                        </Button>
                      )}
                      {isOpen && (
                        <>
                          <Button size="sm" icon={CreditCard} disabled={busy} onClick={() => setCheckoutTarget(a)}>
                            Check out
                          </Button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => act(a, 'no-show')}
                            className="rounded-lg p-2 text-neutral-400 hover:bg-warning-tint hover:text-warning disabled:opacity-40"
                            aria-label="Mark as no-show"
                            title="Mark as no-show"
                          >
                            <UserX size={16} />
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setCancelTarget(a)}
                            className="rounded-lg p-2 text-neutral-400 hover:bg-error-tint hover:text-error disabled:opacity-40"
                            aria-label="Cancel appointment"
                            title="Cancel"
                          >
                            <Ban size={16} />
                          </button>
                        </>
                      )}
                      {a.status === 'completed' && (
                        <span className="flex items-center gap-1.5 text-sm font-medium text-success">
                          <CheckCheck size={16} /> Done
                        </span>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      <BookAppointmentModal
        isOpen={bookingOpen}
        onClose={() => setBookingOpen(false)}
        defaultDate={date}
        onBooked={(_bookings, bookedDate) => {
          setFilter('open')
          if (bookedDate !== date) setDate(bookedDate)
          else reload()
        }}
      />

      <CheckoutAppointmentModal
        appointment={checkoutTarget}
        onClose={() => setCheckoutTarget(null)}
        onCheckedOut={(invoice, tendered) => {
          setCheckoutTarget(null)
          setReceipt({ invoice, tendered })
        }}
      />

      <Modal
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="Cancel appointment?"
        width="max-w-md"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCancelTarget(null)}>
              Keep it
            </Button>
            <Button
              variant="danger"
              onClick={async () => {
                const target = cancelTarget
                setCancelTarget(null)
                await act(target, 'cancel', { reason: 'Cancelled at the branch' })
              }}
            >
              Cancel appointment
            </Button>
          </div>
        }
      >
        <p className="text-sm text-neutral-600">
          {cancelTarget?.customer?.name}&apos;s {cancelTarget?.service?.name} at {formatTime(cancelTarget?.scheduled_at)} will be cancelled
          {cancelTarget?.customer?.email ? ' and they will be emailed.' : '.'}
        </p>
      </Modal>
    </div>
  )
}
