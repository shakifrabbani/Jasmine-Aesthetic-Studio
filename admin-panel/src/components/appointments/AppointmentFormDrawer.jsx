import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Drawer } from '@/components/ui/Drawer'
import { Button, Select, Input, Textarea } from '@/components/ui'
import { useBookAppointment, useUpdateAppointment } from '@/hooks/useAppointments'
import { useCustomersList } from '@/hooks/useCustomers'
import { useServicesList } from '@/hooks/useServices'
import { useStaffList } from '@/hooks/useStaff'
import { useToast } from '@/hooks/useToast'
import { applyApiErrors } from '@/utils/applyApiErrors'
import { BranchField } from '@/components/branches/BranchField'
import { BranchBadge } from '@/components/branches/BranchBadge'
import { useBranchFocus, useBranchPayload } from '@/hooks/useBranches'

// Datasets here are small (dozens, not thousands) — a plain populated
// <Select> is simpler and faster to build than an async search-select, and
// there's no real UX cost at this scale.
const LOOKUP_PARAMS = { per_page: 100 }

const appointmentSchema = z.object({
  branch_uuid: z.string(),
  customer_uuid: z.string().min(1, 'Select a customer'),
  service_uuid: z.string().min(1, 'Select a service'),
  staff_uuid: z.string(),
  scheduled_at: z.string().min(1, 'Pick a date and time'),
  notes: z.string().max(1000).or(z.literal('')),
})

const emptyValues = { branch_uuid: '', customer_uuid: '', service_uuid: '', staff_uuid: '', scheduled_at: '', notes: '' }

// <input type="datetime-local"> needs "YYYY-MM-DDTHH:mm" with no timezone —
// the API gives back an ISO string with one, so trim it for the edit form.
function toDatetimeLocal(isoString) {
  if (!isoString) return ''
  return isoString.slice(0, 16)
}

function valuesFromAppointment(appointment) {
  return {
    branch_uuid: appointment.branch?.uuid ?? '',
    customer_uuid: appointment.customer?.uuid ?? '',
    service_uuid: appointment.service?.uuid ?? '',
    staff_uuid: appointment.staff?.uuid ?? '',
    scheduled_at: toDatetimeLocal(appointment.scheduled_at),
    notes: appointment.notes ?? '',
  }
}

export function AppointmentFormDrawer({ isOpen, onClose, appointment, defaultDate }) {
  const isEditing = Boolean(appointment)
  const bookAppointment = useBookAppointment()
  const updateAppointment = useUpdateAppointment()
  const toast = useToast()
  const { needsBranchField } = useBranchFocus()
  const withBranch = useBranchPayload()

  const { data: customersPage } = useCustomersList(LOOKUP_PARAMS)
  const { data: servicesPage } = useServicesList(LOOKUP_PARAMS)
  const { data: staffPage } = useStaffList(LOOKUP_PARAMS)

  const {
    register,
    handleSubmit,
    setError,
    reset,
    watch,
    formState: { errors },
  } = useForm({ resolver: zodResolver(appointmentSchema), defaultValues: emptyValues })

  const chosenBranchUuid = watch('branch_uuid')

  useEffect(() => {
    if (!isOpen) return
    if (appointment) {
      reset(valuesFromAppointment(appointment))
    } else {
      reset({ ...emptyValues, scheduled_at: defaultDate ? `${defaultDate}T09:00` : '' })
    }
  }, [isOpen, appointment, defaultDate, reset])

  const isPending = bookAppointment.isPending || updateAppointment.isPending

  const onSubmit = (formValues) => {
    if (!isEditing && needsBranchField && !formValues.branch_uuid) {
      setError('branch_uuid', { message: 'Choose which branch the appointment is at' })
      return
    }

    // An appointment stays at its branch; staff picked below belong to it.
    const { branch_uuid: _branch, ...editable } = formValues
    const values = isEditing ? editable : withBranch(formValues)
    const payload = {
      ...values,
      staff_uuid: values.staff_uuid || null,
      scheduled_at: values.scheduled_at.replace('T', ' ') + ':00',
    }

    const onError = (error) => {
      const message = applyApiErrors(error, setError)
      if (message) toast.error(isEditing ? 'Update failed' : 'Booking failed', message)
    }

    if (isEditing) {
      // Editing never reassigns the customer — that's structural, not an edit.
      const { customer_uuid: _customer_uuid, ...updatePayload } = payload
      updateAppointment.mutate(
        { uuid: appointment.uuid, values: updatePayload },
        {
          onSuccess: () => {
            toast.success('Appointment updated')
            onClose()
          },
          onError,
        },
      )
    } else {
      bookAppointment.mutate(payload, {
        onSuccess: () => {
          toast.success('Appointment booked')
          onClose()
        },
        onError,
      })
    }
  }

  const customerOptions = (customersPage?.data ?? []).map((c) => ({ value: c.uuid, label: `${c.name} — ${c.phone}` }))
  const serviceOptions = (servicesPage?.data ?? []).map((s) => ({ value: s.uuid, label: `${s.name} (${s.duration_minutes} min)` }))
  // Only the appointment's branch team can be assigned — the API enforces the
  // same rule. While no branch is chosen yet (All branches, new booking) the
  // list waits for one rather than offering everyone.
  const branchForStaff = isEditing ? appointment.branch?.uuid : chosenBranchUuid
  const staffOptions = (staffPage?.data ?? [])
    .filter((s) => !needsBranchField && !isEditing ? true : s.branch?.uuid === branchForStaff)
    .map((s) => ({ value: s.uuid, label: s.name }))

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Appointment' : 'Book Appointment'}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit(onSubmit)} isLoading={isPending}>
            {isEditing ? 'Save changes' : 'Book appointment'}
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        {isEditing ? (
          appointment.branch && (
            <p className="flex items-center gap-2 text-xs text-gray-500">At <BranchBadge branch={appointment.branch} /></p>
          )
        ) : (
          <BranchField error={errors.branch_uuid?.message} {...register('branch_uuid')} />
        )}
        <Select
          label="Customer"
          placeholder="Select a customer"
          options={customerOptions}
          error={errors.customer_uuid?.message}
          disabled={isEditing}
          {...register('customer_uuid')}
        />
        <Select
          label="Service"
          placeholder="Select a service"
          options={serviceOptions}
          error={errors.service_uuid?.message}
          {...register('service_uuid')}
        />
        <Select
          label="Staff (optional)"
          placeholder={needsBranchField && !isEditing && !chosenBranchUuid ? 'Choose a branch first' : 'Unassigned'}
          options={staffOptions}
          error={errors.staff_uuid?.message}
          {...register('staff_uuid')}
        />
        <Input
          label="Date & time"
          type="datetime-local"
          error={errors.scheduled_at?.message}
          {...register('scheduled_at')}
        />
        <Textarea label="Notes" rows={3} error={errors.notes?.message} {...register('notes')} />
      </form>
    </Drawer>
  )
}
