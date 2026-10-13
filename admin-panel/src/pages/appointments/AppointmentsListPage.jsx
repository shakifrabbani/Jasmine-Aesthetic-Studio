import { useUrlFilter } from '@/hooks/useUrlFilter'
import { useSelector } from 'react-redux'
import { selectAppointmentScope } from '@/services/branch/appointmentScope'
import { useEffect, useMemo, useState } from 'react'
import {
  Plus, Pencil, Check, X as XIcon, Ban, CheckCircle2, DollarSign, Bell, FileText, Calendar as CalendarIcon, List, Eye, Zap,
} from 'lucide-react'
import {
  Button, Card, Table, Badge, Select, SearchBar, Pagination, SkeletonTable, EmptyState, Modal, Textarea,
} from '@/components/ui'
import { AppointmentFormDrawer } from '@/components/appointments/AppointmentFormDrawer'
import { AppointmentDetailsDrawer } from '@/components/appointments/AppointmentDetailsDrawer'
import { AppointmentsCalendar } from '@/components/appointments/AppointmentsCalendar'
import { QuickBookingWizard } from '@/components/appointments/QuickBookingWizard'
import {
  useAppointmentsList,
  useApproveAppointment,
  useRejectAppointment,
  useCancelAppointment,
  useCompleteAppointment,
  useRecordPayment,
  useSendReminder,
} from '@/hooks/useAppointments'
import { useToast } from '@/hooks/useToast'
import { formatCurrencyPrecise, formatDateTime } from '@/utils/format'
import { useBranchFocus } from '@/hooks/useBranches'
import { BranchBadge } from '@/components/branches/BranchBadge'

const PER_PAGE = 10
const STATUS_VARIANT = { pending: 'warning', approved: 'info', rejected: 'danger', completed: 'success', cancelled: 'default' }
const PAYMENT_VARIANT = { unpaid: 'warning', paid: 'success', refunded: 'default' }
const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'pending_group', label: 'Pending / Approved' },
  { value: 'cancelled_group', label: 'Cancelled / Rejected / No-show' },
  { value: 'no_show', label: 'No-show' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
]
const PAYMENT_METHOD_OPTIONS = [
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card' },
  { value: 'online', label: 'Online' },
]

function ReasonModal({ target, onClose }) {
  const [reason, setReason] = useState('')
  const reject = useRejectAppointment()
  const cancel = useCancelAppointment()
  const toast = useToast()
  const isPending = reject.isPending || cancel.isPending

  if (!target) return null

  const submit = () => {
    const mutation = target.action === 'reject' ? reject : cancel
    mutation.mutate(
      { uuid: target.appointment.uuid, reason: reason.trim() || undefined },
      {
        onSuccess: () => {
          toast.success(`Appointment ${target.action === 'reject' ? 'rejected' : 'cancelled'}`)
          onClose()
        },
        onError: () => toast.error('Action failed', 'Please try again.'),
      },
    )
  }

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={target.action === 'reject' ? 'Reject appointment?' : 'Cancel appointment?'}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Back</Button>
          <Button variant="danger" onClick={submit} isLoading={isPending}>
            {target.action === 'reject' ? 'Reject' : 'Cancel appointment'}
          </Button>
        </div>
      }
    >
      <Textarea label="Reason (optional)" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
    </Modal>
  )
}

function PaymentModal({ appointment, onClose }) {
  const [method, setMethod] = useState('card')
  const recordPayment = useRecordPayment()
  const toast = useToast()

  if (!appointment) return null

  const submit = () => {
    recordPayment.mutate(
      { uuid: appointment.uuid, values: { payment_status: 'paid', payment_method: method } },
      {
        onSuccess: () => {
          toast.success('Payment recorded')
          onClose()
        },
        onError: () => toast.error('Failed to record payment'),
      },
    )
  }

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Record payment"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} isLoading={recordPayment.isPending}>Mark as paid</Button>
        </div>
      }
    >
      <p className="mb-4 text-sm text-gray-600">
        Amount due: <span className="font-medium text-gray-900">{formatCurrencyPrecise(appointment.price)}</span>
      </p>
      <Select label="Payment method" options={PAYMENT_METHOD_OPTIONS} value={method} onChange={(e) => setMethod(e.target.value)} />
    </Modal>
  )
}

function InvoiceModal({ appointment, onClose }) {
  if (!appointment) return null

  return (
    <Modal isOpen onClose={onClose} title="Invoice">
      <div className="space-y-3 text-sm">
        <div className="flex justify-between"><span className="text-gray-500">Invoice #</span><span className="font-medium">{appointment.invoice_number}</span></div>
        <div className="flex justify-between"><span className="text-gray-500">Reference</span><span>{appointment.reference}</span></div>
        <div className="flex justify-between"><span className="text-gray-500">Customer</span><span>{appointment.customer?.name}</span></div>
        <div className="flex justify-between"><span className="text-gray-500">Service</span><span>{appointment.service?.name}</span></div>
        <div className="flex justify-between"><span className="text-gray-500">Date</span><span>{formatDateTime(appointment.scheduled_at)}</span></div>
        <div className="flex justify-between border-t border-gray-100 pt-3"><span className="text-gray-500">Amount</span><span className="font-medium">{formatCurrencyPrecise(appointment.price)}</span></div>
        <div className="flex justify-between">
          <span className="text-gray-500">Payment status</span>
          <Badge variant={PAYMENT_VARIANT[appointment.payment_status]}>{appointment.payment_status}</Badge>
        </div>
      </div>
    </Modal>
  )
}

export function AppointmentsListPage() {
  const scope = useSelector(selectAppointmentScope)
  return <BranchAppointmentsPage key={scope} />
}

function BranchAppointmentsPage() {
  const [view, setView] = useState('list')
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useUrlFilter('status')
  const [dateFrom, setDateFrom] = useUrlFilter('date_from')
  const [dateTo, setDateTo] = useUrlFilter('date_to')
  const [formTarget, setFormTarget] = useState(null)
  const [reasonTarget, setReasonTarget] = useState(null)
  const [paymentTarget, setPaymentTarget] = useState(null)
  const [invoiceTarget, setInvoiceTarget] = useState(null)
  const [detailsTarget, setDetailsTarget] = useState(null)
  const [wizardOpen, setWizardOpen] = useState(false)

  const toast = useToast()
  const { showBranchColumn, selectedBranch } = useBranchFocus()

  useEffect(() => {
    const id = setTimeout(() => setSearch(searchInput), 400)
    return () => clearTimeout(id)
  }, [searchInput])

  useEffect(() => setPage(1), [search, statusFilter, dateFrom, dateTo])

  const params = useMemo(
    () => ({ page, per_page: PER_PAGE, search: search || undefined, 'filter[status]': statusFilter.endsWith('_group') ? undefined : statusFilter || undefined, status_group: statusFilter.endsWith('_group') ? statusFilter : undefined, date_from: dateFrom || undefined, date_to: dateTo || undefined }),
    [page, search, statusFilter, dateFrom, dateTo],
  )

  const query = useAppointmentsList(params)
  const approve = useApproveAppointment()
  const complete = useCompleteAppointment()
  const sendReminder = useSendReminder()

  const appointments = query.data?.data ?? []
  const meta = query.data?.meta

  const doApprove = (a) => approve.mutate(a.uuid, { onSuccess: () => toast.success('Appointment approved') })
  const doComplete = (a) => complete.mutate(a.uuid, { onSuccess: () => toast.success('Appointment completed', 'Reward points awarded if applicable.') })
  const doReminder = (a) =>
    sendReminder.mutate(a.uuid, {
      onSuccess: () => toast.success('Reminder sent'),
      onError: (error) => toast.error('Could not send reminder', error.response?.data?.message ?? 'Please try again.'),
    })

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Appointments</h1>
          <p className="mt-1 text-sm text-gray-500">
            {selectedBranch ? `Appointments at ${selectedBranch.name}` : 'Book, manage and track appointments across every branch'}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" leadingIcon={Zap} onClick={() => setWizardOpen(true)}>
            Quick Book
          </Button>
          <Button leadingIcon={Plus} onClick={() => setFormTarget({ appointment: null, defaultDate: null })}>
            Book Appointment
          </Button>
        </div>
      </div>

      <div className="flex w-fit rounded-lg border border-gray-200 bg-white p-1 text-sm">
        <button
          type="button"
          onClick={() => setView('list')}
          className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition-colors ${view === 'list' ? 'bg-primary text-white' : 'text-gray-600 hover:bg-gray-100'}`}
        >
          <List size={14} /> List
        </button>
        <button
          type="button"
          onClick={() => setView('calendar')}
          className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition-colors ${view === 'calendar' ? 'bg-primary text-white' : 'text-gray-600 hover:bg-gray-100'}`}
        >
          <CalendarIcon size={14} /> Calendar
        </button>
      </div>

      {view === 'calendar' ? (
        <AppointmentsCalendar
          onBookDay={(dateKey) => setFormTarget({ appointment: null, defaultDate: dateKey })}
          onSelectAppointment={(a) => setFormTarget({ appointment: a, defaultDate: null })}
        />
      ) : (
        <Card>
          <Card.Body className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <SearchBar value={searchInput} onChange={setSearchInput} placeholder="Search by customer, service, or reference…" className="sm:max-w-xs" />
              <Select options={STATUS_FILTER_OPTIONS} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="sm:max-w-[10rem]" />
            <input type="date" aria-label="From date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="h-10 rounded-lg border border-gray-300 px-3 text-sm" />
            <input type="date" aria-label="To date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="h-10 rounded-lg border border-gray-300 px-3 text-sm" />
            </div>

            {query.isLoading ? (
              <SkeletonTable rows={PER_PAGE} columns={7} />
            ) : appointments.length === 0 ? (
              <EmptyState title="No appointments found" description="Try adjusting your search or filters, or book a new appointment." />
            ) : (
              <Table>
                <Table.Head>
                  <Table.Row>
                    <Table.HeaderCell>Customer</Table.HeaderCell>
                    {showBranchColumn && <Table.HeaderCell>Branch</Table.HeaderCell>}
                    <Table.HeaderCell>Service</Table.HeaderCell>
                    <Table.HeaderCell>Staff</Table.HeaderCell>
                    <Table.HeaderCell>When</Table.HeaderCell>
                    <Table.HeaderCell>Status</Table.HeaderCell>
                    <Table.HeaderCell>Payment</Table.HeaderCell>
                    <Table.HeaderCell className="text-right">Actions</Table.HeaderCell>
                  </Table.Row>
                </Table.Head>
                <Table.Body>
                  {appointments.map((a) => (
                    <Table.Row key={a.uuid}>
                      <Table.Cell>
                        <div className="font-medium text-gray-900">{a.customer?.name ?? '—'}</div>
                        <div className="text-xs text-gray-400">{a.reference}</div>
                      </Table.Cell>
                      {showBranchColumn && <Table.Cell><BranchBadge branch={a.branch} /></Table.Cell>}
                      <Table.Cell>{a.service?.name ?? '—'}</Table.Cell>
                      <Table.Cell>{a.staff?.name ?? 'Unassigned'}</Table.Cell>
                      <Table.Cell>{formatDateTime(a.scheduled_at)}</Table.Cell>
                      <Table.Cell>
                        <Badge variant={STATUS_VARIANT[a.status]}>{a.status}</Badge>
                      </Table.Cell>
                      <Table.Cell>
                        <Badge variant={PAYMENT_VARIANT[a.payment_status]}>{a.payment_status}</Badge>
                      </Table.Cell>
                      <Table.Cell>
                        <div className="flex justify-end gap-0.5">
                          <button type="button" onClick={() => setDetailsTarget(a)} className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100" aria-label="View details" title="View details">
                            <Eye size={15} />
                          </button>
                          {a.status === 'pending' && (
                            <>
                              <button type="button" onClick={() => doApprove(a)} className="rounded-md p-1.5 text-green-600 hover:bg-green-50" aria-label="Approve" title="Approve">
                                <Check size={15} />
                              </button>
                              <button type="button" onClick={() => setReasonTarget({ appointment: a, action: 'reject' })} className="rounded-md p-1.5 text-red-600 hover:bg-red-50" aria-label="Reject" title="Reject">
                                <XIcon size={15} />
                              </button>
                            </>
                          )}
                          {a.status === 'approved' && (
                            <button type="button" onClick={() => doComplete(a)} className="rounded-md p-1.5 text-green-600 hover:bg-green-50" aria-label="Mark completed" title="Mark completed">
                              <CheckCircle2 size={15} />
                            </button>
                          )}
                          {(a.status === 'pending' || a.status === 'approved') && (
                            <>
                              <button type="button" onClick={() => setReasonTarget({ appointment: a, action: 'cancel' })} className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100" aria-label="Cancel" title="Cancel">
                                <Ban size={15} />
                              </button>
                              <button type="button" onClick={() => doReminder(a)} className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100" aria-label="Send reminder" title="Send reminder">
                                <Bell size={15} />
                              </button>
                            </>
                          )}
                          {a.status === 'completed' && a.payment_status === 'unpaid' && (
                            <button type="button" onClick={() => setPaymentTarget(a)} className="rounded-md p-1.5 text-primary hover:bg-primary-tint" aria-label="Record payment" title="Record payment">
                              <DollarSign size={15} />
                            </button>
                          )}
                          {a.invoice_number && (
                            <button type="button" onClick={() => setInvoiceTarget(a)} className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100" aria-label="View invoice" title="View invoice">
                              <FileText size={15} />
                            </button>
                          )}
                          {(a.status === 'pending' || a.status === 'approved') && (
                            <button
                              type="button"
                              onClick={() => setFormTarget({ appointment: a, defaultDate: null })}
                              className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100"
                              aria-label="Edit"
                              title="Edit"
                            >
                              <Pencil size={15} />
                            </button>
                          )}
                        </div>
                      </Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table>
            )}

            {meta && meta.last_page > 1 && <Pagination currentPage={meta.current_page} totalPages={meta.last_page} onPageChange={setPage} />}
          </Card.Body>
        </Card>
      )}

      <AppointmentFormDrawer
        isOpen={Boolean(formTarget)}
        onClose={() => setFormTarget(null)}
        appointment={formTarget?.appointment}
        defaultDate={formTarget?.defaultDate}
      />
      <AppointmentDetailsDrawer
        isOpen={Boolean(detailsTarget)}
        onClose={() => setDetailsTarget(null)}
        appointment={detailsTarget}
        onRequestReasonAction={(appointment, action) => {
          setDetailsTarget(null)
          setReasonTarget({ appointment, action })
        }}
        onRequestPayment={(appointment) => {
          setDetailsTarget(null)
          setPaymentTarget(appointment)
        }}
        onRequestInvoice={(appointment) => {
          setDetailsTarget(null)
          setInvoiceTarget(appointment)
        }}
        onRequestEdit={(appointment) => {
          setDetailsTarget(null)
          setFormTarget({ appointment, defaultDate: null })
        }}
      />
      <ReasonModal target={reasonTarget} onClose={() => setReasonTarget(null)} />
      <PaymentModal appointment={paymentTarget} onClose={() => setPaymentTarget(null)} />
      <InvoiceModal appointment={invoiceTarget} onClose={() => setInvoiceTarget(null)} />
      <QuickBookingWizard isOpen={wizardOpen} onClose={() => setWizardOpen(false)} />
    </div>
  )
}
