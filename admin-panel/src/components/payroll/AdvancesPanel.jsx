import { useEffect, useState } from 'react'
import { Ban, Plus } from 'lucide-react'
import { Badge, Button, EmptyState, Input, Modal, Pagination, Select, SkeletonTable, Table } from '@/components/ui'
import { ReasonModal } from '@/components/payroll/ReasonModal'
import { ADVANCE_STATUS_VARIANT, PAYMENT_METHOD_OPTIONS, todayISO } from '@/components/payroll/payrollConstants'
import { useAdvances, useCancelAdvance, useIssueAdvance } from '@/hooks/usePayroll'
import { useRole } from '@/hooks/useRole'
import { useStaffList } from '@/hooks/useStaff'
import { useToast } from '@/hooks/useToast'
import { apiFieldErrors } from '@/utils/apiFieldErrors'
import { formatCurrencyPrecise, formatDate } from '@/utils/format'

const STATUS_OPTIONS = [
  { value: '', label: 'All advances' },
  { value: 'active', label: 'Being recovered' },
  { value: 'settled', label: 'Settled' },
  { value: 'cancelled', label: 'Cancelled' },
]

const empty = { staff_uuid: '', amount: '', installment_amount: '', issued_on: todayISO(), payment_method: 'cash', reason: '' }

function IssueAdvanceModal({ isOpen, onClose }) {
  const toast = useToast()
  const issue = useIssueAdvance()
  const staffQuery = useStaffList({ per_page: 100, 'filter[status]': 'active' })
  const [values, setValues] = useState(empty)
  const [errors, setErrors] = useState({})

  useEffect(() => {
    if (!isOpen) return
    setValues({ ...empty, issued_on: todayISO() })
    setErrors({})
  }, [isOpen])

  const set = (field) => (e) => setValues((v) => ({ ...v, [field]: e.target.value }))
  const options = (staffQuery.data?.data ?? []).map((member) => ({ value: member.uuid, label: member.name }))

  const submit = () => {
    setErrors({})
    issue.mutate(
      { ...values, amount: Number(values.amount), installment_amount: values.installment_amount === '' ? undefined : Number(values.installment_amount), reason: values.reason || undefined },
      {
        onSuccess: () => {
          toast.success('Advance recorded', 'It will be taken back through payroll.')
          onClose()
        },
        onError: (error) => {
          const { fields, message } = apiFieldErrors(error)
          setErrors(message ? { general: message } : fields)
        },
      },
    )
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Give a salary advance"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} isLoading={issue.isPending} disabled={!values.staff_uuid || !(Number(values.amount) > 0)}>
            Give advance
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Select label="Staff member" placeholder="Choose…" options={options} value={values.staff_uuid} onChange={set('staff_uuid')} error={errors.staff_uuid} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Input label="Amount" type="number" min="1" step="0.01" value={values.amount} onChange={set('amount')} error={errors.amount} />
          <Input label="Recover per month" type="number" min="1" step="0.01" value={values.installment_amount} onChange={set('installment_amount')} error={errors.installment_amount} helperText="Leave empty to take it all from the next payroll." />
          <Input label="Date given" type="date" max={todayISO()} value={values.issued_on} onChange={set('issued_on')} error={errors.issued_on} />
          <Select label="Given by" options={PAYMENT_METHOD_OPTIONS} value={values.payment_method} onChange={set('payment_method')} error={errors.payment_method} />
        </div>
        <Input label="Reason" value={values.reason} onChange={set('reason')} error={errors.reason} />
        <p className="text-xs text-gray-500">The cash given out is booked as a salary expense now; the recovery later reduces what is paid, so nothing is counted twice.</p>
        {errors.general && <p className="text-sm text-red-600">{errors.general}</p>}
      </div>
    </Modal>
  )
}

export function AdvancesPanel() {
  const toast = useToast()
  const { isSuperAdmin } = useRole()
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState('')
  const [issuing, setIssuing] = useState(false)
  const [cancelling, setCancelling] = useState(null)
  const [reasonError, setReasonError] = useState(null)
  const cancel = useCancelAdvance()

  useEffect(() => setPage(1), [status])
  const query = useAdvances({ page, per_page: 10, status: status || undefined })
  const advances = query.data?.data ?? []
  const meta = query.data?.meta

  const confirmCancel = (reason) => {
    setReasonError(null)
    cancel.mutate(
      { uuid: cancelling.uuid, reason },
      {
        onSuccess: () => {
          toast.success('Advance cancelled')
          setCancelling(null)
        },
        onError: (error) => {
          const { fields, message } = apiFieldErrors(error)
          setReasonError(Object.values(fields)[0] ?? message)
        },
      },
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Select options={STATUS_OPTIONS} value={status} onChange={(e) => setStatus(e.target.value)} className="sm:max-w-[12rem]" />
        <Button leadingIcon={Plus} onClick={() => setIssuing(true)}>
          Give advance
        </Button>
      </div>

      {query.isLoading ? (
        <SkeletonTable rows={5} columns={7} />
      ) : advances.length === 0 ? (
        <EmptyState title="No advances" description="Advances and loans given to staff, and how much of each has been recovered, appear here." />
      ) : (
        <Table>
          <Table.Head>
            <Table.Row>
              <Table.HeaderCell>Staff</Table.HeaderCell>
              <Table.HeaderCell>Date</Table.HeaderCell>
              <Table.HeaderCell className="text-right">Amount</Table.HeaderCell>
              <Table.HeaderCell className="text-right">Per month</Table.HeaderCell>
              <Table.HeaderCell className="text-right">Recovered</Table.HeaderCell>
              <Table.HeaderCell className="text-right">Outstanding</Table.HeaderCell>
              <Table.HeaderCell>Status</Table.HeaderCell>
              <Table.HeaderCell className="text-right">Actions</Table.HeaderCell>
            </Table.Row>
          </Table.Head>
          <Table.Body>
            {advances.map((a) => (
              <Table.Row key={a.uuid}>
                <Table.Cell>
                  <div className="font-medium text-gray-900">{a.staff?.name}</div>
                  {a.reason && <div className="max-w-[16rem] truncate text-xs text-gray-400">{a.reason}</div>}
                </Table.Cell>
                <Table.Cell>{formatDate(a.issued_on)}</Table.Cell>
                <Table.Cell className="text-right">{formatCurrencyPrecise(a.amount)}</Table.Cell>
                <Table.Cell className="text-right">{a.installment_amount ? formatCurrencyPrecise(a.installment_amount) : 'All at once'}</Table.Cell>
                <Table.Cell className="text-right">{formatCurrencyPrecise(a.recovered_amount)}</Table.Cell>
                <Table.Cell className="text-right font-semibold text-gray-900">{a.status === 'cancelled' ? '—' : formatCurrencyPrecise(a.outstanding)}</Table.Cell>
                <Table.Cell>
                  <Badge variant={ADVANCE_STATUS_VARIANT[a.status]}>{a.status === 'active' ? 'being recovered' : a.status}</Badge>
                </Table.Cell>
                <Table.Cell>
                  <div className="flex justify-end">
                    {isSuperAdmin && a.status === 'active' && a.recovered_amount <= 0 && (
                      <button type="button" onClick={() => { setReasonError(null); setCancelling(a) }} className="rounded-md p-2 text-gray-500 hover:bg-red-50 hover:text-red-600" aria-label="Cancel advance" title="Cancel — nothing recovered yet">
                        <Ban size={16} />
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

      <IssueAdvanceModal isOpen={issuing} onClose={() => setIssuing(false)} />
      <ReasonModal
        isOpen={Boolean(cancelling)}
        onClose={() => setCancelling(null)}
        title="Cancel this advance?"
        description="Only for an advance entered by mistake. Its cash entry is removed from the expenses."
        confirmLabel="Cancel advance"
        isLoading={cancel.isPending}
        error={reasonError}
        onConfirm={confirmCancel}
      />
    </div>
  )
}
