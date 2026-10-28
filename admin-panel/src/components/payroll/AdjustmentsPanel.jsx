import { useEffect, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Badge, Button, EmptyState, Input, Modal, Pagination, Select, SkeletonTable, Table } from '@/components/ui'
import { ADJUSTMENT_CATEGORY_OPTIONS, ADJUSTMENT_KIND_OPTIONS, monthLabel } from '@/components/payroll/payrollConstants'
import { useAdjustments, useCreateAdjustment, useDeleteAdjustment } from '@/hooks/usePayroll'
import { useStaffList } from '@/hooks/useStaff'
import { useToast } from '@/hooks/useToast'
import { apiFieldErrors } from '@/utils/apiFieldErrors'
import { formatCurrencyPrecise } from '@/utils/format'

function AdjustmentModal({ isOpen, onClose, period }) {
  const toast = useToast()
  const create = useCreateAdjustment()
  const staffQuery = useStaffList({ per_page: 100, 'filter[status]': 'active' })
  const [values, setValues] = useState({ staff_uuid: '', period, kind: 'earning', category: 'bonus', amount: '', reason: '' })
  const [errors, setErrors] = useState({})

  useEffect(() => {
    if (!isOpen) return
    setValues({ staff_uuid: '', period, kind: 'earning', category: 'bonus', amount: '', reason: '' })
    setErrors({})
  }, [isOpen, period])

  const set = (field) => (e) => setValues((v) => ({ ...v, [field]: e.target.value }))
  const setKind = (e) => setValues((v) => ({ ...v, kind: e.target.value, category: ADJUSTMENT_CATEGORY_OPTIONS[e.target.value][0].value }))
  const options = (staffQuery.data?.data ?? []).map((member) => ({ value: member.uuid, label: member.name }))

  const submit = () => {
    setErrors({})
    create.mutate(
      { ...values, amount: Number(values.amount), reason: values.reason || undefined },
      {
        onSuccess: () => {
          toast.success('Saved', 'It will be included when this month’s payroll is generated or recalculated.')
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
      title="Add bonus or deduction"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} isLoading={create.isPending} disabled={!values.staff_uuid || !(Number(values.amount) > 0)}>
            Save
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Select label="Staff member" placeholder="Choose…" options={options} value={values.staff_uuid} onChange={set('staff_uuid')} error={errors.staff_uuid} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Select label="Type" options={ADJUSTMENT_KIND_OPTIONS} value={values.kind} onChange={setKind} error={errors.kind} />
          <Select label="Category" options={ADJUSTMENT_CATEGORY_OPTIONS[values.kind]} value={values.category} onChange={set('category')} error={errors.category} />
          <Input label="Amount" type="number" min="0.01" step="0.01" value={values.amount} onChange={set('amount')} error={errors.amount} />
          <Input label="For month" type="month" value={values.period} onChange={set('period')} error={errors.period} />
        </div>
        <Input label="Reason" value={values.reason} onChange={set('reason')} error={errors.reason} />
        {errors.general && <p className="text-sm text-red-600">{errors.general}</p>}
      </div>
    </Modal>
  )
}

export function AdjustmentsPanel({ period }) {
  const toast = useToast()
  const [page, setPage] = useState(1)
  const [adding, setAdding] = useState(false)
  const remove = useDeleteAdjustment()

  useEffect(() => setPage(1), [period])
  const query = useAdjustments({ page, per_page: 10, period })
  const rows = query.data?.data ?? []
  const meta = query.data?.meta

  const runDelete = (row) => {
    remove.mutate(row.uuid, {
      onSuccess: () => toast.success('Removed'),
      onError: (error) => toast.error('Could not remove it', apiFieldErrors(error).fields.adjustment ?? apiFieldErrors(error).message),
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-gray-500">Bonuses, allowances and deductions for {monthLabel(period)}. They are picked up when that month’s payroll is generated or recalculated.</p>
        <Button leadingIcon={Plus} onClick={() => setAdding(true)} className="shrink-0">
          Add
        </Button>
      </div>

      {query.isLoading ? (
        <SkeletonTable rows={5} columns={5} />
      ) : rows.length === 0 ? (
        <EmptyState title="Nothing for this month" description="Add a bonus, overtime, a late-arrival cut or any other one-off amount." />
      ) : (
        <Table>
          <Table.Head>
            <Table.Row>
              <Table.HeaderCell>Staff</Table.HeaderCell>
              <Table.HeaderCell>Type</Table.HeaderCell>
              <Table.HeaderCell>Reason</Table.HeaderCell>
              <Table.HeaderCell className="text-right">Amount</Table.HeaderCell>
              <Table.HeaderCell>In payroll?</Table.HeaderCell>
              <Table.HeaderCell className="text-right">Actions</Table.HeaderCell>
            </Table.Row>
          </Table.Head>
          <Table.Body>
            {rows.map((row) => (
              <Table.Row key={row.uuid}>
                <Table.Cell className="font-medium text-gray-900">{row.staff?.name}</Table.Cell>
                <Table.Cell>
                  <Badge variant={row.kind === 'earning' ? 'success' : 'danger'}>{row.category.replace('_', ' ')}</Badge>
                </Table.Cell>
                <Table.Cell className="max-w-[18rem] truncate">{row.reason ?? '—'}</Table.Cell>
                <Table.Cell className={`text-right font-medium ${row.kind === 'earning' ? 'text-green-600' : 'text-red-600'}`}>
                  {row.kind === 'earning' ? '+' : '−'}
                  {formatCurrencyPrecise(row.amount)}
                </Table.Cell>
                <Table.Cell>{row.in_payroll ? <Badge variant="info">Included</Badge> : <Badge>Waiting</Badge>}</Table.Cell>
                <Table.Cell>
                  <div className="flex justify-end">
                    {!row.in_payroll && (
                      <button type="button" onClick={() => runDelete(row)} className="rounded-md p-2 text-gray-500 hover:bg-red-50 hover:text-red-600" aria-label="Remove">
                        <Trash2 size={16} />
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
      <AdjustmentModal isOpen={adding} onClose={() => setAdding(false)} period={period} />
    </div>
  )
}
