import { useEffect, useState } from 'react'
import { CheckCircle2, ChevronLeft, ChevronRight, User, Scissors, UserCog, CalendarDays, Clock, CreditCard } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Button, Select, DatePicker, Spinner, EmptyState } from '@/components/ui'
import { useCustomersList } from '@/hooks/useCustomers'
import { useServicesList } from '@/hooks/useServices'
import { useStaffList } from '@/hooks/useStaff'
import { useBookAppointment, useAvailableSlots, useRecordPayment } from '@/hooks/useAppointments'
import { useToast } from '@/hooks/useToast'
import { useBranchFocus } from '@/hooks/useBranches'
import { formatCurrencyPrecise } from '@/utils/format'
import { cn } from '@/utils/cn'

const LOOKUP_PARAMS = { per_page: 100 }

const STEPS = [
  { key: 'customer', label: 'Customer', icon: User },
  { key: 'service', label: 'Service', icon: Scissors },
  { key: 'staff', label: 'Staff', icon: UserCog },
  { key: 'date', label: 'Date', icon: CalendarDays },
  { key: 'slot', label: 'Time', icon: Clock },
  { key: 'payment', label: 'Payment', icon: CreditCard },
  { key: 'confirm', label: 'Confirm', icon: CheckCircle2 },
]

const PAYMENT_OPTIONS = [
  { value: '', label: "Don't collect payment now" },
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card' },
  { value: 'online', label: 'Online' },
]

const emptyState = {
  customerUuid: '',
  serviceUuid: '',
  staffUuid: '',
  date: '',
  time: '',
  paymentMethod: '',
}

function todayIso() {
  return new Date().toISOString().slice(0, 10)
}

export function QuickBookingWizard({ isOpen, onClose }) {
  const [step, setStep] = useState(0)
  const [form, setForm] = useState(emptyState)
  const [booked, setBooked] = useState(null)
  const toast = useToast()
  const { showBranchColumn } = useBranchFocus()

  const { data: customersPage } = useCustomersList(LOOKUP_PARAMS)
  const { data: servicesPage } = useServicesList({ ...LOOKUP_PARAMS, 'filter[status]': 'published' })
  const { data: staffPage } = useStaffList(LOOKUP_PARAMS)
  const slotsQuery = useAvailableSlots(
    { staffUuid: form.staffUuid, serviceUuid: form.serviceUuid, date: form.date },
    step === 4,
  )

  const bookAppointment = useBookAppointment()
  const recordPayment = useRecordPayment()

  useEffect(() => {
    if (!isOpen) return
    setStep(0)
    setForm(emptyState)
    setBooked(null)
  }, [isOpen])

  const customers = customersPage?.data ?? []
  const services = servicesPage?.data ?? []
  const staffMembers = staffPage?.data ?? []
  const selectedService = services.find((s) => s.uuid === form.serviceUuid)
  const selectedStaff = staffMembers.find((s) => s.uuid === form.staffUuid)
  const selectedCustomer = customers.find((c) => c.uuid === form.customerUuid)

  const canAdvance = [
    Boolean(form.customerUuid),
    Boolean(form.serviceUuid),
    Boolean(form.staffUuid),
    Boolean(form.date),
    Boolean(form.time),
    true, // payment step is optional
    false, // confirmation is terminal
  ][step]

  const goNext = () => setStep((s) => Math.min(s + 1, STEPS.length - 1))
  const goBack = () => setStep((s) => Math.max(s - 1, 0))

  const submitBooking = () => {
    bookAppointment.mutate(
      {
        customer_uuid: form.customerUuid,
        service_uuid: form.serviceUuid,
        staff_uuid: form.staffUuid,
        scheduled_at: `${form.date} ${form.time}:00`,
      },
      {
        onSuccess: (created) => {
          if (form.paymentMethod) {
            recordPayment.mutate({ uuid: created.uuid, values: { payment_status: 'paid', payment_method: form.paymentMethod } })
          }
          setBooked(created)
          setStep(6)
        },
        onError: (error) => {
          toast.error('Booking failed', error.response?.data?.errors?.scheduled_at?.[0] ?? error.response?.data?.message ?? 'Please try again.')
        },
      },
    )
  }

  const handleClose = () => {
    onClose()
  }

  const stepKey = STEPS[step].key

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Quick Booking" size="lg">
      <div className="mb-6 flex items-center justify-between">
        {STEPS.map((s, i) => (
          <div key={s.key} className="flex flex-1 flex-col items-center gap-1">
            <span
              className={cn(
                'flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold',
                i < step ? 'bg-primary text-white' : i === step ? 'bg-primary-tint text-primary-hover ring-2 ring-primary' : 'bg-gray-100 text-gray-400',
              )}
            >
              {i < step ? <CheckCircle2 size={16} /> : i + 1}
            </span>
            <span className={cn('hidden text-[10px] sm:block', i === step ? 'font-medium text-gray-700' : 'text-gray-400')}>{s.label}</span>
          </div>
        ))}
      </div>

      <div className="min-h-[16rem]">
        {stepKey === 'customer' && (
          <Select
            label="Select Customer"
            placeholder="Choose a customer…"
            options={customers.map((c) => ({ value: c.uuid, label: `${c.name} — ${c.phone}` }))}
            value={form.customerUuid}
            onChange={(e) => setForm((f) => ({ ...f, customerUuid: e.target.value }))}
          />
        )}

        {stepKey === 'service' && (
          <Select
            label="Select Service"
            placeholder="Choose a service…"
            options={services.map((s) => ({ value: s.uuid, label: `${s.name} — ${s.duration_minutes} min — ${formatCurrencyPrecise(s.effective_price ?? s.price)}` }))}
            value={form.serviceUuid}
            onChange={(e) => setForm((f) => ({ ...f, serviceUuid: e.target.value, time: '' }))}
          />
        )}

        {stepKey === 'staff' && (
          <Select
            label="Select Staff"
            placeholder="Choose a staff member…"
            // The booking lands at the chosen artist's branch — label it while
            // the switcher shows staff from every branch.
            options={staffMembers.map((s) => ({
              value: s.uuid,
              label: [s.name, s.specialization ?? s.designation, showBranchColumn ? s.branch?.name : null].filter(Boolean).join(' — '),
            }))}
            value={form.staffUuid}
            onChange={(e) => setForm((f) => ({ ...f, staffUuid: e.target.value, time: '' }))}
          />
        )}

        {stepKey === 'date' && (
          <DatePicker
            label="Select Date"
            type="date"
            min={todayIso()}
            value={form.date}
            onChange={(e) => setForm((f) => ({ ...f, date: e.target.value, time: '' }))}
          />
        )}

        {stepKey === 'slot' && (
          <div>
            <p className="mb-2 text-sm font-medium text-gray-700">Available Time Slots</p>
            {slotsQuery.isLoading ? (
              <Spinner size="sm" />
            ) : !slotsQuery.data?.length ? (
              <EmptyState title="No open slots" description="Try a different date or staff member." />
            ) : (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {slotsQuery.data.map((slot) => (
                  <button
                    key={slot.start}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, time: slot.start }))}
                    className={cn(
                      'rounded-lg border px-3 py-2 text-sm font-medium transition-colors',
                      form.time === slot.start ? 'border-primary bg-primary text-white' : 'border-gray-200 text-gray-700 hover:border-primary hover:bg-primary-tint',
                    )}
                  >
                    {slot.start}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {stepKey === 'payment' && (
          <div className="space-y-4">
            <div className="rounded-lg bg-gray-50 p-4 text-sm">
              <div className="flex justify-between"><span className="text-gray-500">Service</span><span className="font-medium">{selectedService?.name}</span></div>
              <div className="mt-1 flex justify-between"><span className="text-gray-500">Amount due</span><span className="font-semibold text-gray-900">{formatCurrencyPrecise(selectedService?.effective_price ?? selectedService?.price)}</span></div>
            </div>
            <Select
              label="Collect payment now?"
              options={PAYMENT_OPTIONS}
              value={form.paymentMethod}
              onChange={(e) => setForm((f) => ({ ...f, paymentMethod: e.target.value }))}
              helperText="Optional — you can always record payment later from the appointment list."
            />
          </div>
        )}

        {stepKey === 'confirm' && (
          <div className="flex flex-col items-center justify-center py-6 text-center">
            {booked ? (
              <>
                <CheckCircle2 size={40} className="mb-3 text-green-500" />
                <p className="text-lg font-semibold text-gray-900">Appointment booked!</p>
                <p className="mt-1 text-sm text-gray-500">
                  {selectedCustomer?.name} · {selectedService?.name} · {form.date} at {form.time}
                </p>
                <p className="mt-1 text-xs text-gray-400">Reference: {booked.reference}</p>
              </>
            ) : (
              <div className="w-full space-y-3 text-left text-sm">
                <div className="flex justify-between"><span className="text-gray-500">Customer</span><span className="font-medium">{selectedCustomer?.name}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">Service</span><span className="font-medium">{selectedService?.name}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">Staff</span><span className="font-medium">{selectedStaff?.name}</span></div>
                {selectedStaff?.branch && (
                  <div className="flex justify-between"><span className="text-gray-500">Branch</span><span className="font-medium">{selectedStaff.branch.name}</span></div>
                )}
                <div className="flex justify-between"><span className="text-gray-500">When</span><span className="font-medium">{form.date} at {form.time}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">Payment</span><span className="font-medium">{form.paymentMethod || 'Not collected now'}</span></div>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="mt-6 flex justify-between border-t border-gray-100 pt-4">
        {booked ? (
          <Button className="ml-auto" onClick={handleClose}>Done</Button>
        ) : (
          <>
            <Button variant="outline" leadingIcon={ChevronLeft} onClick={goBack} disabled={step === 0}>
              Back
            </Button>
            {stepKey === 'confirm' ? (
              <Button onClick={submitBooking} isLoading={bookAppointment.isPending}>
                Confirm Booking
              </Button>
            ) : (
              <Button trailingIcon={ChevronRight} onClick={goNext} disabled={!canAdvance}>
                Next
              </Button>
            )}
          </>
        )}
      </div>
    </Modal>
  )
}
