import { useMemo, useState } from 'react'
import { Ban, CalendarClock, Check, CheckCheck, CreditCard, RefreshCw, UserX } from 'lucide-react'
import { clinicApi } from '../../api/clinicApi'
import { apiErrorMessage } from '../../api/client'
import { usePolling } from '../../hooks/usePolling'
import { useClinic } from '../../providers/ClinicContext'
import { useSession } from '../../providers/SessionContext'
import { TopBar } from '../../components/layout/TopBar'
import { WaitingRequests } from '../../components/appointments/WaitingRequests'
import { waitingElsewhere } from '../../lib/waiting'
import { Button } from '../../components/ui/Button'
import { DayPicker } from '../../components/ui/DayPicker'
import { Badge, EmptyState, ErrorBanner, Modal, Segmented, Spinner } from '../../components/ui/Feedback'
import { formatDayLabel, formatMoney, formatPhone, formatTime, localDateIso } from '../../lib/format'
import { addItem, emptyBill, priceLabel } from '../../lib/clinicBill'

const STATUS = {
  pending: { label: 'Pending', tone: 'amber' },
  confirmed: { label: 'Confirmed', tone: 'blue' },
  completed: { label: 'Completed', tone: 'green' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
  no_show: { label: 'No-show', tone: 'red' },
  rescheduled: { label: 'Rescheduled', tone: 'neutral' },
}
const TYPES = { consultation: 'Consultation', treatment: 'Treatment', follow_up: 'Follow-up' }

// The same four views as the Studio's appointment book.
const FILTERS = [
  { value: 'open', label: 'Upcoming' },
  { value: 'all', label: 'All' },
  { value: 'completed', label: 'Completed' },
  { value: 'closed', label: 'Cancelled / no-show' },
]

const endsAt = (row) => (row.duration_minutes ? new Date(new Date(row.scheduled_at).getTime() + row.duration_minutes * 60000).toISOString() : null)

/**
 * The clinic's appointments for a day (website bookings and the ones the
 * clinic made), laid out as the Studio's appointment book: confirm, check
 * out, mark a no-show or cancel. Check out turns one into a bill for that
 * patient with its treatment on it; the appointment is marked done when the
 * bill is saved. Requests waiting on any other day from today on are listed
 * above the day: a website booking for tomorrow is seen at once.
 */
export function ClinicAppointmentsScreen({ onNavigate }) {
  const { clinic } = useSession()
  const { updateBill, openBill } = useClinic()
  const [date, setDate] = useState(localDateIso())
  const [filter, setFilter] = useState('open')
  const [busy, setBusy] = useState(null)
  const [actionError, setActionError] = useState(null)
  const [cancelTarget, setCancelTarget] = useState(null)

  const { data, error, isLoading, reload } = usePolling(
    () => clinicApi.appointments(date).then((rows) => [...rows].sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at))),
    [date],
    30000,
  )

  // Every request still waiting, from today on: the website books days ahead.
  const waiting = usePolling(() => clinicApi.waitingRequests(localDateIso()), [], 30000)

  const rows = useMemo(() => {
    const list = data ?? []
    if (filter === 'open') return list.filter((a) => ['pending', 'confirmed'].includes(a.status))
    if (filter === 'completed') return list.filter((a) => a.status === 'completed')
    if (filter === 'closed') return list.filter((a) => ['cancelled', 'no_show', 'rescheduled'].includes(a.status))
    return list
  }, [data, filter])
  const pendingCount = (waiting.data ?? []).length

  const setStatus = async (row, status) => {
    setActionError(null)
    setBusy(row.uuid)
    try {
      await clinicApi.setAppointmentStatus(row, status)
      await Promise.all([reload(), waiting.reload()])
    } catch (err) {
      setActionError(apiErrorMessage(err, 'The appointment could not be updated.'))
    } finally {
      setBusy(null)
    }
  }

  // The appointment's bill opens on a free tab (a new one if there's room); only when every tab holds a bill is one replaced, after asking.
  const checkOut = (row) => {
    const next = { ...emptyBill(), patient: row.patient, appointment: row, lines: row.treatment ? addItem([], row.treatment, 'treatment') : [] }
    if (!openBill(next)) {
      if (!window.confirm('Every bill tab is in use. Replace the bill on screen with this appointment?')) return
      updateBill(next)
    }
    onNavigate('bill')
  }

  return (
    <div className="flex h-full flex-1 flex-col">
      <TopBar
        title="Appointments"
        subtitle={pendingCount > 0 ? `${pendingCount} request${pendingCount === 1 ? '' : 's'} waiting to be confirmed` : `${formatDayLabel(date)} at ${clinic?.name ?? 'the clinic'}`}
        actions={
          <>
            <DayPicker value={date} onChange={setDate} />
            <Button variant="outline" icon={RefreshCw} isLoading={isLoading} onClick={reload}>
              Refresh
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
          rows={waitingElsewhere(waiting.data ?? [], date).map((row) => ({
            uuid: row.uuid,
            scheduled_at: row.scheduled_at,
            name: row.patient?.name ?? 'Patient',
            detail: [TYPES[row.type] ?? row.type, row.treatment?.name, formatPhone(row.patient?.phone)].filter(Boolean).join(' · '),
            appointment: row,
          }))}
          busyUuid={busy}
          onConfirm={(row) => setStatus(row.appointment, 'confirmed')}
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
              icon={CalendarClock}
              title={filter === 'open' ? 'Nothing upcoming' : 'No appointments here'}
              description={`No ${filter === 'all' ? '' : FILTERS.find((f) => f.value === filter)?.label.toLowerCase() + ' '}appointments at the clinic for ${formatDayLabel(date).toLowerCase()}.`}
            />
          ) : (
            <div className="space-y-2.5">
              {rows.map((row) => {
                const status = STATUS[row.status] ?? { label: row.status, tone: 'neutral' }
                const isOpen = ['pending', 'confirmed'].includes(row.status)
                const isBusy = busy === row.uuid
                const end = endsAt(row)

                return (
                  <div key={row.uuid} className={`flex items-center gap-5 rounded-2xl border bg-white px-5 py-4 shadow-soft ${row.status === 'pending' ? 'border-warning/40' : 'border-neutral-200/80'}`}>
                    <div className="w-20 shrink-0 text-center">
                      <p className="text-lg font-bold">{formatTime(row.scheduled_at)}</p>
                      {end && <p className="text-[11px] text-neutral-400">to {formatTime(end)}</p>}
                    </div>
                    <div className="h-12 w-px bg-neutral-200" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">
                        {row.patient?.name ?? 'Patient'} {row.patient?.mrn && <span className="font-normal text-neutral-400">{row.patient.mrn}</span>}
                      </p>
                      <p className="truncate text-sm text-neutral-500">
                        {[TYPES[row.type] ?? row.type, row.treatment?.name, row.staff?.name, formatPhone(row.patient?.phone)].filter(Boolean).join(' · ')}
                      </p>
                      {row.notes && <p className="mt-0.5 truncate text-xs text-neutral-400">{row.notes}</p>}
                    </div>
                    <div className="w-28 shrink-0 text-right">
                      {row.treatment && <p className="font-semibold">{priceLabel(row.treatment, (v) => formatMoney(v))}</p>}
                      <Badge tone={status.tone} className="mt-1">
                        {status.label}
                      </Badge>
                    </div>
                    <div className="flex shrink-0 items-center justify-end gap-2">
                      {row.status === 'pending' && (
                        <Button size="sm" variant="soft" icon={Check} isLoading={isBusy} onClick={() => setStatus(row, 'confirmed')}>
                          Confirm
                        </Button>
                      )}
                      {isOpen && (
                        <>
                          <Button size="sm" icon={CreditCard} disabled={isBusy} onClick={() => checkOut(row)}>
                            Check out
                          </Button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => window.confirm(`Mark ${row.patient?.name ?? 'this patient'} as a no-show?`) && setStatus(row, 'no_show')}
                            className="rounded-lg p-2 text-neutral-400 hover:bg-warning-tint hover:text-warning disabled:opacity-40"
                            aria-label="Mark as no-show"
                            title="Mark as no-show"
                          >
                            <UserX size={16} />
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setCancelTarget(row)}
                            className="rounded-lg p-2 text-neutral-400 hover:bg-error-tint hover:text-error disabled:opacity-40"
                            aria-label="Cancel appointment"
                            title="Cancel"
                          >
                            <Ban size={16} />
                          </button>
                        </>
                      )}
                      {row.status === 'completed' && (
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
                await setStatus(target, 'cancelled')
              }}
            >
              Cancel appointment
            </Button>
          </div>
        }
      >
        <p className="text-sm text-neutral-600">
          {cancelTarget?.patient?.name ?? 'The patient'}&apos;s {cancelTarget?.treatment?.name ?? TYPES[cancelTarget?.type]?.toLowerCase() ?? 'appointment'} at {formatTime(cancelTarget?.scheduled_at)} will be cancelled.
        </p>
      </Modal>
    </div>
  )
}
