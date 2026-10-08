import { useEffect, useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { posApi } from '../../api/posApi'
import { apiErrorMessage } from '../../api/client'
import { useCatalog } from '../../providers/CatalogContext'
import { useSession } from '../../providers/SessionContext'
import { formatMoney, localDateIso, localDateTimeToIso } from '../../lib/format'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Feedback'
import { SelectField, TextArea, TextField } from '../ui/Field'
import { CustomerLookup } from '../sale/CustomerLookup'

const emptyForm = (date) => ({ customer: { name: '', phone: '', email: '' }, services: [], staffUuid: '', date, time: '12:00', notes: '' })

/**
 * Phone / walk-in booking from the till. The services are booked
 * back-to-back from the chosen time; when a nail tech is picked, their
 * schedule, breaks, leave and existing bookings are checked by the server.
 * Bookings taken at the branch are confirmed straight away.
 */
export function BookAppointmentModal({ isOpen, onClose, defaultDate, onBooked }) {
  const { services, deals, staff } = useCatalog()
  const { settings } = useSession()
  const currency = settings?.currency ?? 'PKR'
  const [form, setForm] = useState(() => emptyForm(defaultDate))
  const [search, setSearch] = useState('')
  const [error, setError] = useState(null)
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    if (isOpen) {
      setForm(emptyForm(defaultDate >= localDateIso() ? defaultDate : localDateIso()))
      setSearch('')
      setError(null)
    }
  }, [isOpen, defaultDate])

  // Packages can be booked too (e.g. a bridal package by phone), but under
  // their own heading — never mixed into the services list.
  const groups = useMemo(() => {
    const term = search.trim().toLowerCase()
    const match = (s) => !term || s.name.toLowerCase().includes(term) || (s.category ?? '').toLowerCase().includes(term)
    return [
      { key: 'services', title: 'Services', items: services.filter(match) },
      { key: 'deals', title: 'Deals & Packages', items: deals.filter(match) },
    ].filter((group) => group.items.length > 0)
  }, [services, deals, search])

  const chosen = form.services.map((uuid) => [...services, ...deals].find((s) => s.uuid === uuid)).filter(Boolean)
  const totalMinutes = chosen.reduce((sum, s) => sum + (s.duration_minutes ?? 60), 0)
  const estimate = chosen.reduce((sum, s) => sum + Number(s.effective_price ?? 0), 0)

  const toggle = (uuid) =>
    setForm((f) => ({ ...f, services: f.services.includes(uuid) ? f.services.filter((u) => u !== uuid) : [...f.services, uuid] }))

  const submit = async () => {
    setError(null)
    if (!form.customer.name.trim() || !form.customer.phone.trim()) return setError("Enter the client's name and phone number.")
    if (form.services.length === 0) return setError('Choose at least one service.')
    if (!form.date || !form.time) return setError('Choose a date and time.')

    setIsSaving(true)
    try {
      const bookings = await posApi.bookAppointment({
        name: form.customer.name.trim(),
        phone: form.customer.phone.trim(),
        email: form.customer.email?.trim() || undefined,
        service_uuids: form.services,
        staff_uuid: form.staffUuid || undefined,
        scheduled_at: localDateTimeToIso(form.date, form.time),
        notes: form.notes.trim() || undefined,
      })
      onBooked?.(bookings, form.date)
      onClose()
    } catch (err) {
      setError(apiErrorMessage(err, 'The appointment could not be booked.'))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Book an appointment"
      width="max-w-3xl"
      footer={
        <div className="flex items-center justify-between gap-4">
          <p className="text-sm text-neutral-500">
            {chosen.length > 0 ? (
              <>
                {chosen.length} service{chosen.length === 1 ? '' : 's'} · ~{totalMinutes} min · est. <strong className="text-neutral-800">{formatMoney(estimate, currency)}</strong>
              </>
            ) : (
              'No services chosen yet'
            )}
          </p>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={submit} isLoading={isSaving}>
              Confirm booking
            </Button>
          </div>
        </div>
      }
    >
      <div className="grid grid-cols-2 gap-6">
        <div className="space-y-4">
          <CustomerLookup customer={form.customer} onChange={(customer) => setForm((f) => ({ ...f, customer }))} />
          <div className="grid grid-cols-2 gap-3">
            <TextField label="Date" type="date" min={localDateIso()} value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} />
            <TextField label="Start time" type="time" step="900" value={form.time} onChange={(e) => setForm((f) => ({ ...f, time: e.target.value }))} />
          </div>
          <SelectField
            label="Nail tech"
            placeholder="Any available"
            options={staff.map((m) => ({ value: m.uuid, label: m.designation ? `${m.name} — ${m.designation}` : m.name }))}
            value={form.staffUuid}
            onChange={(e) => setForm((f) => ({ ...f, staffUuid: e.target.value }))}
          />
          <TextArea label="Notes" placeholder="Design ideas, allergies, colour preferences…" value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} />
          {error && <p className="rounded-xl bg-error-tint px-3 py-2.5 text-sm text-error">{error}</p>}
        </div>

        <div className="flex min-h-0 flex-col">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-neutral-500">Services</span>
          <div className="relative mb-2">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search services"
              className="h-10 w-full rounded-xl border border-neutral-200 pl-9 pr-3 text-sm focus:border-primary focus:outline-none"
            />
          </div>
          <div className="scrollbar-thin max-h-[22rem] space-y-1 overflow-y-auto rounded-xl border border-neutral-200 p-2">
            {groups.length === 0 && <p className="px-2.5 py-6 text-center text-sm text-neutral-400">Nothing matches “{search}”.</p>}
            {groups.map((group) => (
              <div key={group.key} className="space-y-1">
                <p className="sticky top-0 z-10 bg-white/95 px-2.5 pb-1 pt-2 text-[11px] font-bold uppercase tracking-[0.14em] text-neutral-400 backdrop-blur">
                  {group.title}
                </p>
                {group.items.map((service) => {
                  const checked = form.services.includes(service.uuid)
                  return (
                    <label key={service.uuid} className={`flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 ${checked ? 'bg-primary-tint' : 'hover:bg-neutral-50'}`}>
                      <input type="checkbox" checked={checked} onChange={() => toggle(service.uuid)} className="h-4 w-4 accent-primary" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{service.name}</span>
                        <span className="block text-[11px] text-neutral-400">
                          {service.category} · {service.duration_minutes ?? 60} min
                        </span>
                      </span>
                      <span className="text-sm font-semibold text-primary-text">{formatMoney(service.effective_price, currency)}</span>
                    </label>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  )
}
