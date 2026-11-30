import { useCallback, useEffect, useState } from 'react'
import { CalendarClock, Check, Receipt, RefreshCw, UserX } from 'lucide-react'
import { clinicApi } from '../../api/clinicApi'
import { apiErrorMessage } from '../../api/client'
import { useClinic } from '../../providers/ClinicContext'
import { TopBar } from '../../components/layout/TopBar'
import { Button } from '../../components/ui/Button'
import { DayPicker } from '../../components/ui/DayPicker'
import { Badge, EmptyState, ErrorBanner, Spinner } from '../../components/ui/Feedback'
import { formatPhone, formatTime, localDateIso } from '../../lib/format'
import { addItem, emptyBill } from '../../lib/clinicBill'

const STATUS = {
  pending: ['amber', 'Pending'],
  confirmed: ['blue', 'Confirmed'],
  completed: ['green', 'Done'],
  cancelled: ['neutral', 'Cancelled'],
  no_show: ['red', 'No-show'],
  rescheduled: ['neutral', 'Rescheduled'],
}
const TYPES = { consultation: 'Consultation', treatment: 'Treatment', follow_up: 'Follow-up' }

/**
 * The clinic's appointments for a day (website bookings and the ones the
 * clinic made), earliest first. Bill turns one into a bill for that patient
 * with its treatment on it; the appointment is marked done when the bill is
 * saved.
 */
export function ClinicAppointmentsScreen({ onNavigate }) {
  const { updateBill, bill } = useClinic()
  const [date, setDate] = useState(localDateIso())
  const [state, setState] = useState({ rows: [], isLoading: true, error: null })
  const [busy, setBusy] = useState(null)

  const load = useCallback(() => {
    setState((prev) => ({ ...prev, isLoading: true, error: null }))
    clinicApi
      .appointments(date)
      .then((rows) => setState({ rows: [...rows].sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at)), isLoading: false, error: null }))
      .catch((error) => setState({ rows: [], isLoading: false, error: apiErrorMessage(error) }))
  }, [date])

  useEffect(load, [load])

  const setStatus = async (row, status) => {
    setBusy(row.uuid)
    try {
      await clinicApi.setAppointmentStatus(row, status)
      load()
    } catch (error) {
      setState((prev) => ({ ...prev, error: apiErrorMessage(error, 'The appointment could not be updated.') }))
    } finally {
      setBusy(null)
    }
  }

  const billFor = (row) => {
    if (bill.lines.length > 0 && !window.confirm('A clinic bill is already being made. Replace it with this appointment?')) return
    updateBill({
      ...emptyBill(),
      patient: row.patient,
      appointment: row,
      lines: row.treatment ? addItem([], row.treatment, 'treatment') : [],
    })
    onNavigate('bill')
  }

  return (
    <div className="flex h-full flex-1 flex-col">
      <TopBar
        title="Skin Clinic · Appointments"
        subtitle="Website bookings and the clinic's own, for the day."
        actions={
          <>
            <DayPicker value={date} onChange={setDate} />
            <Button variant="ghost" size="sm" icon={RefreshCw} onClick={load} aria-label="Refresh" />
          </>
        }
      />
      <div className="scrollbar-thin flex-1 space-y-3 overflow-y-auto px-8 py-6 max-[1199px]:px-5">
        {state.error && <ErrorBanner onRetry={load}>{state.error}</ErrorBanner>}
        {state.isLoading && state.rows.length === 0 ? (
          <Spinner label="Loading appointments…" />
        ) : state.rows.length === 0 ? (
          <EmptyState icon={CalendarClock} title="No appointments" description="Nothing is booked at the clinic for this day." />
        ) : (
          state.rows.map((row) => {
            const [tone, label] = STATUS[row.status] ?? ['neutral', row.status]
            const open = row.status === 'pending' || row.status === 'confirmed'
            return (
              <article key={row.uuid} className="flex items-center gap-5 rounded-2xl bg-white px-5 py-4 shadow-soft">
                <div className="w-20 shrink-0 text-center">
                  <p className="font-display text-xl font-semibold text-neutral-900">{formatTime(row.scheduled_at)}</p>
                  <p className="text-xs text-neutral-500">{row.duration_minutes} min</p>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-neutral-900">
                    {row.patient?.name ?? 'Patient'} <span className="font-normal text-neutral-500">{row.patient?.mrn}</span>
                  </p>
                  <p className="truncate text-sm text-neutral-600">
                    {[TYPES[row.type] ?? row.type, row.treatment?.name, row.staff?.name, formatPhone(row.patient?.phone)].filter(Boolean).join(' · ')}
                  </p>
                  {row.notes && <p className="mt-0.5 truncate text-xs text-neutral-500">{row.notes}</p>}
                </div>
                <Badge tone={tone}>{label}</Badge>
                {open && (
                  <div className="flex shrink-0 gap-2">
                    {row.status === 'pending' && (
                      <Button variant="outline" size="sm" icon={Check} isLoading={busy === row.uuid} onClick={() => setStatus(row, 'confirmed')}>
                        Confirm
                      </Button>
                    )}
                    <Button variant="ghost" size="sm" icon={UserX} disabled={busy === row.uuid} onClick={() => window.confirm(`Mark ${row.patient?.name ?? 'this patient'} as a no-show?`) && setStatus(row, 'no_show')}>
                      No-show
                    </Button>
                    <Button size="sm" icon={Receipt} onClick={() => billFor(row)}>
                      Bill
                    </Button>
                  </div>
                )}
              </article>
            )
          })
        )}
      </div>
    </div>
  )
}
