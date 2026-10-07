import { useEffect, useState } from 'react'
import { Check, X as XIcon, Ban, CheckCircle2, UserX, CalendarClock, Trash2, DollarSign, Bell, FileText } from 'lucide-react'
import { Drawer } from '@/components/ui/Drawer'
import { Button, Badge, Input, EmptyState } from '@/components/ui'
import {
  useApproveAppointment,
  useCompleteAppointment,
  useMarkNoShow,
  useRescheduleAppointment,
  useDeleteAppointment,
  useSendReminder,
} from '@/hooks/useAppointments'
import { useToast } from '@/hooks/useToast'
import { formatCurrencyPrecise, formatDateTime } from '@/utils/format'

const STATUS_VARIANT = { pending: 'warning', approved: 'info', rejected: 'danger', completed: 'success', cancelled: 'default', no_show: 'danger' }
const PAYMENT_VARIANT = { unpaid: 'warning', paid: 'success', refunded: 'default' }

function toDatetimeLocal(isoString) {
  if (!isoString) return ''
  return isoString.slice(0, 16)
}

export function AppointmentDetailsDrawer({ isOpen, onClose, appointment, onRequestReasonAction, onRequestPayment, onRequestInvoice, onRequestEdit }) {
  const [rescheduling, setRescheduling] = useState(false)
  const [newTime, setNewTime] = useState('')

  const approve = useApproveAppointment()
  const complete = useCompleteAppointment()
  const markNoShow = useMarkNoShow()
  const reschedule = useRescheduleAppointment()
  const deleteAppointment = useDeleteAppointment()
  const sendReminder = useSendReminder()
  const toast = useToast()

  useEffect(() => {
    if (!isOpen) return
    setRescheduling(false)
    setNewTime(toDatetimeLocal(appointment?.scheduled_at))
  }, [isOpen, appointment])

  if (!appointment) {
    return (
      <Drawer isOpen={isOpen} onClose={onClose} title="Appointment Details">
        <EmptyState title="No appointment selected" />
      </Drawer>
    )
  }

  const a = appointment
  const isPending = a.status === 'pending'
  const isApproved = a.status === 'approved'

  const doApprove = () => approve.mutate(a.uuid, { onSuccess: () => toast.success('Appointment approved') })
  const doComplete = () =>
    complete.mutate(a.uuid, { onSuccess: () => toast.success('Appointment completed', 'Reward points awarded if applicable.') })
  const doNoShow = () =>
    markNoShow.mutate(a.uuid, {
      onSuccess: () => toast.success('Marked as no-show'),
      onError: () => toast.error('Failed to update', 'Please try again.'),
    })
  const doDelete = () => {
    if (!window.confirm(`Delete appointment ${a.reference}? This moves it to trash.`)) return
    deleteAppointment.mutate(a.uuid, {
      onSuccess: () => {
        toast.success('Appointment deleted')
        onClose()
      },
      onError: () => toast.error('Failed to delete', 'Please try again.'),
    })
  }
  const doReminder = () =>
    sendReminder.mutate(a.uuid, {
      onSuccess: () => toast.success('Reminder sent'),
      onError: (error) => toast.error('Could not send reminder', error.response?.data?.message ?? 'Please try again.'),
    })

  const submitReschedule = () => {
    if (!newTime) return
    reschedule.mutate(
      { uuid: a.uuid, scheduledAt: newTime.replace('T', ' ') + ':00' },
      {
        onSuccess: () => {
          toast.success('Appointment rescheduled')
          setRescheduling(false)
        },
        onError: (error) => toast.error('Reschedule failed', error.response?.data?.errors?.scheduled_at?.[0] ?? 'That slot is not available.'),
      },
    )
  }

  return (
    <Drawer isOpen={isOpen} onClose={onClose} title={`Appointment ${a.reference}`}>
      <div className="space-y-5">
        <div className="flex items-center gap-2">
          <Badge variant={STATUS_VARIANT[a.status]}>{a.status_label ?? a.status}</Badge>
          <Badge variant={PAYMENT_VARIANT[a.payment_status]}>{a.payment_status}</Badge>
        </div>

        <dl className="space-y-2.5 text-sm">
          <div className="flex justify-between"><dt className="text-gray-500">Customer</dt><dd className="font-medium text-gray-900">{a.customer?.name ?? '—'}</dd></div>
          <div className="flex justify-between"><dt className="text-gray-500">Phone</dt><dd>{a.customer?.phone ?? '—'}</dd></div>
          {a.customer?.email && <div className="flex justify-between"><dt className="text-gray-500">Email</dt><dd>{a.customer.email}</dd></div>}
          <div className="flex justify-between"><dt className="text-gray-500">Service</dt><dd>{a.service?.name ?? '—'}</dd></div>
          {a.service?.duration_minutes && <div className="flex justify-between"><dt className="text-gray-500">Duration</dt><dd>{a.service.duration_minutes} min</dd></div>}
          <div className="flex justify-between"><dt className="text-gray-500">Staff</dt><dd>{a.staff?.name ?? 'Unassigned'}</dd></div>
          <div className="flex justify-between"><dt className="text-gray-500">Start</dt><dd>{formatDateTime(a.scheduled_at)}</dd></div>
          {a.ends_at && <div className="flex justify-between"><dt className="text-gray-500">End</dt><dd>{formatDateTime(a.ends_at)}</dd></div>}
          <div className="flex justify-between"><dt className="text-gray-500">Price</dt><dd className="font-medium">{formatCurrencyPrecise(a.price)}</dd></div>
          {a.invoice_number && <div className="flex justify-between"><dt className="text-gray-500">Invoice</dt><dd>{a.invoice_number}</dd></div>}
          {a.notes && <div><dt className="text-gray-500">Notes</dt><dd className="mt-1 text-gray-700">{a.notes}</dd></div>}
        </dl>

        {rescheduling ? (
          <div className="rounded-lg border border-gray-200 p-3">
            <Input label="New date & time" type="datetime-local" value={newTime} onChange={(e) => setNewTime(e.target.value)} />
            <div className="mt-2 flex justify-end gap-2">
              <Button size="sm" variant="outline" onClick={() => setRescheduling(false)}>Cancel</Button>
              <Button size="sm" onClick={submitReschedule} isLoading={reschedule.isPending}>Save new time</Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2 border-t border-gray-100 pt-4">
            {isPending && (
              <>
                <Button size="sm" leadingIcon={Check} onClick={doApprove} isLoading={approve.isPending}>Approve</Button>
                <Button size="sm" variant="outline" leadingIcon={XIcon} onClick={() => onRequestReasonAction(a, 'reject')}>Reject</Button>
              </>
            )}
            {isApproved && (
              <Button size="sm" leadingIcon={CheckCircle2} onClick={doComplete} isLoading={complete.isPending}>Complete</Button>
            )}
            {(isPending || isApproved) && (
              <>
                <Button size="sm" variant="outline" leadingIcon={CalendarClock} onClick={() => setRescheduling(true)}>Reschedule</Button>
                <Button size="sm" variant="outline" leadingIcon={Ban} onClick={() => onRequestReasonAction(a, 'cancel')}>Cancel</Button>
                <Button size="sm" variant="outline" leadingIcon={UserX} onClick={doNoShow} isLoading={markNoShow.isPending}>No-show</Button>
                <Button size="sm" variant="outline" leadingIcon={Bell} onClick={doReminder} isLoading={sendReminder.isPending}>Send reminder</Button>
                <Button size="sm" variant="outline" onClick={() => onRequestEdit(a)}>Edit</Button>
              </>
            )}
            {a.status === 'completed' && a.payment_status === 'unpaid' && (
              <Button size="sm" leadingIcon={DollarSign} onClick={() => onRequestPayment(a)}>Record payment</Button>
            )}
            {a.invoice_number && (
              <Button size="sm" variant="outline" leadingIcon={FileText} onClick={() => onRequestInvoice(a)}>Invoice</Button>
            )}
            <Button size="sm" variant="danger" leadingIcon={Trash2} onClick={doDelete} isLoading={deleteAppointment.isPending} className="ml-auto">
              Delete
            </Button>
          </div>
        )}
      </div>
    </Drawer>
  )
}
