import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useSearchParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { Input, Dropdown, Textarea, Button } from '@/components/ui'
import { ServiceChecklist } from './ServiceChecklist'
import { SelectionSummary } from './SelectionSummary'
import { StaffPicker } from './StaffPicker'
import { BranchPicker } from './BranchPicker'
import { usePublicBranches, usePublicServices, useWebsiteSettings } from '@/hooks/usePublicContent'
import { bookingApi } from '@/services/api/booking'
import { useShowPrices } from '@/hooks/useShowPrices'
import { formatCurrency } from '@/utils/currency'
import { excludeMaleServices } from '@/utils/excludeMaleServices'

const DEALS_CATEGORY = 'Deals & Packages'
const DAY_KEYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']

/** 'YYYY-MM-DD' -> 'monday' etc, parsed as a local date (not UTC) so it can't land on the wrong day near midnight. */
function dayKeyFromDate(dateStr) {
  if (!dateStr) return null
  const [year, month, day] = dateStr.split('-').map(Number)
  return DAY_KEYS[new Date(year, month - 1, day).getDay()]
}

function formatTime12h(hour24, minute) {
  const period = hour24 >= 12 ? 'PM' : 'AM'
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12
  return `${hour12}:${String(minute).padStart(2, '0')} ${period}`
}

/**
 * Half-hour slots between a day's open/close ("11:00"/"20:00"), stopping at
 * the last slot that still leaves 30 minutes before close. Returns [] for a
 * missing/malformed day (treated the same as closed).
 */
function generateTimeSlots(day) {
  if (!day || day.closed || !day.open || !day.close) return []
  const [openH, openM] = day.open.split(':').map(Number)
  const [closeH, closeM] = day.close.split(':').map(Number)
  const openMinutes = openH * 60 + openM
  const closeMinutes = closeH * 60 + closeM

  const slots = []
  for (let t = openMinutes; t + 30 <= closeMinutes; t += 30) {
    slots.push(formatTime12h(Math.floor(t / 60), t % 60))
  }
  return slots
}

/** "9:00 AM" + "2026-08-13" -> "2026-08-13T09:00:00", the naive local datetime the API expects. */
function combineDateAndTime(dateStr, timeStr) {
  const match = timeStr?.match(/^(\d{1,2}):(\d{2})\s?(AM|PM)$/i)
  if (!dateStr || !match) return null

  let hour = Number(match[1])
  const minute = match[2]
  const meridiem = match[3].toUpperCase()
  if (meridiem === 'PM' && hour !== 12) hour += 12
  if (meridiem === 'AM' && hour === 12) hour = 0

  return `${dateStr}T${String(hour).padStart(2, '0')}:${minute}:00`
}

function Field({ label, children }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-semibold tracking-wide text-neutral-500 uppercase">
        {label}
      </span>
      {children}
    </div>
  )
}

function toggleItem(current, item) {
  return current.some((entry) => entry.id === item.id)
    ? current.filter((entry) => entry.id !== item.id)
    : [...current, item]
}

/** First API validation message worth showing, in the order a guest would fix them. */
function firstApiError(error) {
  const errors = error?.response?.data?.errors
  return errors?.branch_uuid?.[0] ?? errors?.scheduled_at?.[0] ?? errors?.staff_uuid?.[0] ?? error?.response?.data?.message ?? null
}

/**
 * "Request an appointment" form — submits a real guest booking request
 * (POST /public/appointments), one row per selected service, scheduled
 * back-to-back and reviewed by admin as a `pending` appointment.
 *
 * Multi-branch: the guest picks a branch first — every active branch is
 * listed. That branch's menu (the salon menu at its prices, minus anything
 * it doesn't offer, plus its own items) fills the services list, its own
 * opening hours drive the time slots, its staff fill the artist picker, and
 * the request is filed under it — so it lands in that branch's admin.
 * `?branch=` (uuid or slug) pre-selects one — "Book at this branch" links.
 */
export function BookingForm() {
  const [searchParams] = useSearchParams()
  const preselectedUuid = searchParams.get('service')
  const preselectedBranch = searchParams.get('branch')

  const { data: settings, isLoading: isLoadingSettings } = useWebsiteSettings()
  const currency = settings?.currency
  const showPrices = useShowPrices()

  const { data: rawBranches, isLoading: isLoadingBranches } = usePublicBranches()
  const branches = rawBranches ?? []
  const isMultiBranch = branches.length > 1
  const [branchChoice, setBranchChoice] = useState(preselectedBranch ?? '')
  // Derived, not stored: a lone branch is implied, and a ?branch= value that
  // matches nothing (closed branch, stale link) simply selects nothing.
  const branch =
    branches.find((b) => b.uuid === branchChoice || b.slug === branchChoice) ??
    (branches.length === 1 ? branches[0] : null)
  const branchUuid = branch?.uuid ?? ''
  const needsBranch = isMultiBranch && !branch

  // The chosen branch's menu, at its prices (the salon menu until one is chosen).
  const { data: rawServices, isLoading: isLoadingRawServices } = usePublicServices(branchUuid ? { branch: branchUuid } : {})
  const services = useMemo(() => excludeMaleServices(rawServices), [rawServices])
  // Wait on settings too — a price formatted before it resolves would use
  // formatCurrency's USD fallback.
  const isLoadingServices = isLoadingRawServices || isLoadingSettings || isLoadingBranches
  const menuById = useMemo(() => new Map(services.map((service) => [service.uuid, service])), [services])

  // What the guest picked, by id; the name/price shown always come from the
  // chosen branch's menu, so switching branch can never carry a stale price
  // — or a service that branch doesn't offer — into the booking.
  const [picks, setPicks] = useState(() => (preselectedUuid ? [{ id: preselectedUuid, label: null }] : []))
  const menuReady = !needsBranch && !isLoadingServices && Boolean(rawServices)
  const selectedServices = useMemo(
    () =>
      menuReady
        ? picks
            .filter((pick) => menuById.has(pick.id))
            .map((pick) => {
              const service = menuById.get(pick.id)
              return {
                id: service.uuid,
                label: service.name,
                price: formatCurrency(service.effective_price, currency),
                priceValue: service.effective_price,
                isDeal: service.category === DEALS_CATEGORY,
              }
            })
        : [],
    [menuReady, picks, menuById, currency],
  )
  const unavailablePicks = menuReady ? picks.filter((pick) => !menuById.has(pick.id)) : []
  const [staffUuid, setStaffUuid] = useState('')
  const [showAllServices, setShowAllServices] = useState(!preselectedUuid)

  // Deals aren't tied to any one specialist, so no artist preference is
  // offered once one is part of the selection — same rule the desktop kiosk
  // never had to think about (it never asks for an artist at all).
  const hasDeal = selectedServices.some((item) => item.isDeal)
  useEffect(() => {
    if (hasDeal && staffUuid) setStaffUuid('')
  }, [hasDeal, staffUuid])

  const [availabilityMessage, setAvailabilityMessage] = useState(null)
  const [submitError, setSubmitError] = useState(null)
  const [isSubmitted, setIsSubmitted] = useState(false)

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm()

  const date = watch('date')
  const time = watch('time')

  // Each branch keeps its own hours (the API already falls back to the
  // salon-wide ones); until a branch is chosen there's nothing to show.
  const businessHours = branch?.business_hours ?? (needsBranch ? null : settings?.business_hours)
  const dayHours = businessHours?.[dayKeyFromDate(date)] ?? null
  const isClosedDay = Boolean(date) && !needsBranch && (!dayHours || dayHours.closed)
  const timeSlots = generateTimeSlots(dayHours)

  // A date or branch change can leave a previously-picked time outside the
  // new day's hours (different day, branch, or a closed day) — clear it
  // instead of silently submitting a now-invalid slot.
  useEffect(() => {
    if (time && !timeSlots.includes(time)) setValue('time', '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, branchUuid])

  function chooseBranch(uuid) {
    setBranchChoice(uuid)
    // Artists work at one branch — a pick from the old branch can't carry over.
    setStaffUuid('')
  }

  // Live "is this artist free at this time" check — only meaningful once a
  // specific staff member is chosen (assertBookable is a no-op otherwise).
  useEffect(() => {
    const primaryServiceUuid = selectedServices[0]?.id
    if (!primaryServiceUuid || !staffUuid || !date || !time) {
      setAvailabilityMessage(null)
      return undefined
    }
    const scheduledAt = combineDateAndTime(date, time)
    if (!scheduledAt) return undefined

    let cancelled = false
    const id = setTimeout(() => {
      bookingApi
        .checkAvailability({
          service_uuid: primaryServiceUuid,
          staff_uuid: staffUuid,
          scheduled_at: scheduledAt,
          branch_uuid: branchUuid || undefined,
        })
        .then(() => {
          if (!cancelled) setAvailabilityMessage(null)
        })
        .catch((error) => {
          if (cancelled) return
          setAvailabilityMessage(firstApiError(error))
        })
    }, 400)

    return () => {
      cancelled = true
      clearTimeout(id)
    }
  }, [selectedServices, staffUuid, date, time, branchUuid])

  async function onSubmit(data) {
    setSubmitError(null)

    if (needsBranch) {
      setSubmitError('Please choose a branch.')
      return
    }

    if (selectedServices.length === 0) {
      setSubmitError('Please select at least one service.')
      return
    }

    const scheduledAt = combineDateAndTime(data.date, data.time)
    if (!scheduledAt) {
      setSubmitError('Please choose a date and time.')
      return
    }

    try {
      await bookingApi.createAppointment({
        branch_uuid: branchUuid || undefined,
        name: data.name,
        phone: data.mobile,
        notes: data.notes || undefined,
        staff_uuid: staffUuid || undefined,
        scheduled_at: scheduledAt,
        service_uuids: selectedServices.map((item) => item.id),
      })
      setIsSubmitted(true)
      reset()
      setPicks([])
      setShowAllServices(true)
      setStaffUuid('')
    } catch (error) {
      setSubmitError(firstApiError(error) ?? 'Something went wrong. Please try again.')
    }
  }

  if (isSubmitted) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="flex flex-col items-center gap-2 py-12 text-center"
      >
        <p className="text-lg font-medium text-black">Request sent!</p>
        <p className="max-w-sm text-sm text-neutral-500">
          We&rsquo;ve received your appointment request{branch ? ` at ${branch.name}` : ''} and will
          confirm it with you shortly.
        </p>
        <Button variant="secondary" size="sm" className="mt-4" onClick={() => setIsSubmitted(false)}>
          Book Another Appointment
        </Button>
      </motion.div>
    )
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-8">
      {(isLoadingBranches || branches.length > 0) && (
        <Field label="Choose Your Branch">
          <BranchPicker
            branches={branches}
            value={branchUuid}
            onChange={chooseBranch}
            isLoading={isLoadingBranches}
          />
        </Field>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Preferred Date">
          <Input
            type="date"
            aria-label="Preferred Date"
            min={new Date().toISOString().slice(0, 10)}
            error={errors.date?.message}
            {...register('date', { required: 'Please choose a date' })}
          />
        </Field>
        <Field label="Time Slot">
          <Dropdown
            aria-label="Time Slot"
            defaultValue=""
            disabled={!date || isClosedDay || needsBranch}
            error={errors.time?.message}
            {...register('time', { required: 'Please choose a time' })}
          >
            <option value="" disabled>
              {needsBranch
                ? 'Choose a branch first…'
                : !date
                  ? 'Choose a date first…'
                  : isClosedDay
                    ? "We're closed this day"
                    : 'Select a time…'}
            </option>
            {timeSlots.map((slot) => (
              <option key={slot} value={slot}>
                {slot}
              </option>
            ))}
          </Dropdown>
        </Field>
      </div>

      {isClosedDay && (
        <p className="text-warning -mt-4 text-sm">
          {isMultiBranch ? `${branch.name} is` : 'We’re'} closed on {dayKeyFromDate(date)}s. Please choose a
          different date{isMultiBranch ? ' or branch' : ''}.
        </p>
      )}

      {availabilityMessage && (
        <p className="text-warning -mt-4 text-sm">
          {availabilityMessage} Try a different artist or time slot.
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Your Name">
          <Input
            placeholder="e.g. Ayesha Khan"
            aria-label="Your Name"
            error={errors.name?.message}
            {...register('name', { required: 'Please enter your name' })}
          />
        </Field>
        <Field label="Mobile Number">
          <Input
            type="tel"
            placeholder="03xx xxxxxxx"
            aria-label="Mobile Number"
            error={errors.mobile?.message}
            {...register('mobile', { required: 'Please enter your mobile number' })}
          />
        </Field>
      </div>

      <Field label="Select Services">
        {unavailablePicks.length > 0 && (
          <p className="bg-warning-tint text-warning rounded-lg px-4 py-3 text-sm">
            {unavailablePicks.map((pick) => pick.label ?? 'The service you picked').join(', ')}{' '}
            {unavailablePicks.length === 1 ? 'isn’t' : 'aren’t'} offered at {branch?.name}. Choose another service, or another branch.
            <button
              type="button"
              onClick={() => setPicks((current) => current.filter((pick) => menuById.has(pick.id)))}
              className="ml-2 font-semibold underline"
            >
              Dismiss
            </button>
          </p>
        )}
        {needsBranch ? (
          <p className="rounded-lg border border-dashed border-neutral-300 px-4 py-6 text-center text-sm text-neutral-500">
            Choose a branch above to see its services{showPrices ? ' and prices' : ''}.
          </p>
        ) : preselectedUuid && !showAllServices && selectedServices.length > 0 ? (
          <div className="flex flex-col gap-3">
            {selectedServices.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-lg border border-neutral-200 px-4 py-3"
              >
                <span className="text-sm font-medium text-black">{item.label}</span>
                {showPrices && <span className="text-primary-text text-sm font-semibold">{item.price}</span>}
              </div>
            ))}
            <button
              type="button"
              onClick={() => setShowAllServices(true)}
              className="text-primary-text self-start text-sm font-medium hover:underline"
            >
              + Add other services
            </button>
          </div>
        ) : (
          <ServiceChecklist
            selectedIds={new Set(selectedServices.map((item) => item.id))}
            onToggle={(item) => setPicks((current) => toggleItem(current, { id: item.id, label: item.label }))}
            services={services}
            isLoading={isLoadingServices}
            currency={currency}
          />
        )}
      </Field>

      {!hasDeal && (
        <Field label="Choose Your Artist">
          <StaffPicker
            branchUuid={branchUuid}
            disabled={needsBranch}
            serviceUuids={selectedServices.map((item) => item.id)}
            value={staffUuid}
            onChange={setStaffUuid}
          />
        </Field>
      )}

      <SelectionSummary
        items={selectedServices}
        currency={currency}
        onRemove={(id) => setPicks((current) => current.filter((entry) => entry.id !== id))}
      />

      <Field label="Anything Else?">
        <Textarea
          rows={4}
          placeholder="Tell us about the look you have in mind…"
          aria-label="Anything else"
          {...register('notes')}
        />
      </Field>

      <div className="flex flex-col gap-2">
        <AnimatePresence>
          {submitError && (
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="text-error text-center text-sm"
            >
              {submitError}
            </motion.p>
          )}
        </AnimatePresence>

        <Button
          type="submit"
          variant="dark"
          size="lg"
          disabled={isSubmitting}
          className="w-full gap-2 tracking-wide uppercase"
        >
          {isSubmitting ? 'Submitting…' : 'Submit Request'}
          <ArrowRight size={18} />
        </Button>
        <p className="text-center text-xs text-neutral-400">
          We&rsquo;ll review your request and confirm your booking shortly.
        </p>
      </div>
    </form>
  )
}
