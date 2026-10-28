import { useEffect, useMemo, useState } from 'react'
import { Eye, Plus } from 'lucide-react'
import { Badge, Button, EmptyState, Pagination, SearchBar, Select, SkeletonTable, Table } from '@/components/ui'
import { GeneratePayrollModal } from '@/components/payroll/GeneratePayrollModal'
import { PayrollDetailDrawer } from '@/components/payroll/PayrollDetailDrawer'
import { StatCard } from '@/components/payroll/StatCard'
import { monthLabel, payrollBadge } from '@/components/payroll/payrollConstants'
import { usePayrollList, usePayrollReport } from '@/hooks/usePayroll'
import { formatCurrencyPrecise } from '@/utils/format'

const PER_PAGE = 10
const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'draft', label: 'Draft' },
  { value: 'pending_approval', label: 'Pending approval' },
  { value: 'approved', label: 'Approved' },
  { value: 'voided', label: 'Voided' },
]
const PAYMENT_OPTIONS = [
  { value: '', label: 'Any payment' },
  { value: 'unpaid', label: 'Unpaid' },
  { value: 'partially_paid', label: 'Partially paid' },
  { value: 'paid', label: 'Paid' },
]

/** The month's payroll: headline numbers, then one row per staff member. */
export function PayrollListPanel({ period }) {
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [paymentStatus, setPaymentStatus] = useState('')
  const [generating, setGenerating] = useState(false)
  const [openUuid, setOpenUuid] = useState(null)

  useEffect(() => {
    const id = setTimeout(() => setSearch(searchInput), 400)
    return () => clearTimeout(id)
  }, [searchInput])
  useEffect(() => setPage(1), [period, search, status, paymentStatus])

  const params = useMemo(
    () => ({ page, per_page: PER_PAGE, period, search: search || undefined, status: status || undefined, payment_status: paymentStatus || undefined }),
    [page, period, search, status, paymentStatus],
  )
  const query = usePayrollList(params)
  const report = usePayrollReport({ from: period, to: period })

  const payrolls = query.data?.data ?? []
  const meta = query.data?.meta
  const s = report.data?.summary

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Payroll expense (paid)" value={formatCurrencyPrecise(s?.total_payroll_expense)} hint={monthLabel(period)} tone="success" />
        <StatCard label="Net payable" value={formatCurrencyPrecise(s?.net_payable)} hint={`${s?.payrolls ?? 0} payroll${s?.payrolls === 1 ? '' : 's'}`} />
        <StatCard label="Still to pay" value={formatCurrencyPrecise(s?.remaining)} hint={`${s?.unpaid_count ?? 0} unpaid · ${s?.partial_count ?? 0} partial`} tone="warning" />
        <StatCard label="Advances outstanding" value={formatCurrencyPrecise(report.data?.advances?.outstanding)} hint="Taken back through payroll" />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <SearchBar value={searchInput} onChange={setSearchInput} placeholder="Search staff…" className="sm:max-w-xs" />
          <Select options={STATUS_OPTIONS} value={status} onChange={(e) => setStatus(e.target.value)} className="sm:max-w-[11rem]" />
          <Select options={PAYMENT_OPTIONS} value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value)} className="sm:max-w-[10rem]" />
        </div>
        <Button leadingIcon={Plus} onClick={() => setGenerating(true)}>
          Generate payroll
        </Button>
      </div>

      {query.isLoading ? (
        <SkeletonTable rows={6} columns={9} />
      ) : payrolls.length === 0 ? (
        <EmptyState title={`No payroll for ${monthLabel(period)}`} description="Generate a payroll for a staff member to see it here." />
      ) : (
        <Table>
          <Table.Head>
            <Table.Row>
              <Table.HeaderCell>Staff ID</Table.HeaderCell>
              <Table.HeaderCell>Name</Table.HeaderCell>
              <Table.HeaderCell>Designation</Table.HeaderCell>
              <Table.HeaderCell>Salary type</Table.HeaderCell>
              <Table.HeaderCell className="text-right">Base salary</Table.HeaderCell>
              <Table.HeaderCell className="text-right">Incentives</Table.HeaderCell>
              <Table.HeaderCell className="text-right">Deductions</Table.HeaderCell>
              <Table.HeaderCell className="text-right">Net payable</Table.HeaderCell>
              <Table.HeaderCell className="text-right">Paid</Table.HeaderCell>
              <Table.HeaderCell className="text-right">Remaining</Table.HeaderCell>
              <Table.HeaderCell>Status</Table.HeaderCell>
              <Table.HeaderCell className="text-right">Actions</Table.HeaderCell>
            </Table.Row>
          </Table.Head>
          <Table.Body>
            {payrolls.map((p) => {
              const badge = payrollBadge(p)
              return (
                <Table.Row key={p.uuid} className={p.status === 'voided' ? 'opacity-60' : undefined}>
                  <Table.Cell className="font-mono text-xs text-gray-500">{p.staff?.code}</Table.Cell>
                  <Table.Cell className="font-medium text-gray-900">{p.staff?.name}</Table.Cell>
                  <Table.Cell>{p.staff?.designation ?? '—'}</Table.Cell>
                  <Table.Cell>{p.salary_type_label}</Table.Cell>
                  <Table.Cell className="text-right">{formatCurrencyPrecise(p.base_amount)}</Table.Cell>
                  <Table.Cell className="text-right">{formatCurrencyPrecise(p.total_incentives)}</Table.Cell>
                  <Table.Cell className="text-right text-red-600">{p.total_deductions > 0 ? `−${formatCurrencyPrecise(p.total_deductions)}` : formatCurrencyPrecise(0)}</Table.Cell>
                  <Table.Cell className="text-right font-semibold text-gray-900">{formatCurrencyPrecise(p.net_payable)}</Table.Cell>
                  <Table.Cell className="text-right">{formatCurrencyPrecise(p.paid_amount)}</Table.Cell>
                  <Table.Cell className="text-right">{p.status === 'voided' ? '—' : formatCurrencyPrecise(p.remaining_balance)}</Table.Cell>
                  <Table.Cell>
                    <Badge variant={badge.variant}>{badge.label}</Badge>
                  </Table.Cell>
                  <Table.Cell>
                    <div className="flex justify-end">
                      <button type="button" onClick={() => setOpenUuid(p.uuid)} className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700" aria-label={`Open payroll for ${p.staff?.name}`} title="View payslip & pay">
                        <Eye size={16} />
                      </button>
                    </div>
                  </Table.Cell>
                </Table.Row>
              )
            })}
          </Table.Body>
        </Table>
      )}

      {meta && meta.last_page > 1 && <Pagination currentPage={meta.current_page} totalPages={meta.last_page} onPageChange={setPage} />}

      <GeneratePayrollModal isOpen={generating} onClose={() => setGenerating(false)} defaultPeriod={period} onGenerated={(payroll) => setOpenUuid(payroll.uuid)} />
      <PayrollDetailDrawer uuid={openUuid} onClose={() => setOpenUuid(null)} />
    </div>
  )
}
