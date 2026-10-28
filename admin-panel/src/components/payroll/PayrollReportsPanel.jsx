import { useState } from 'react'
import { Download, FileSpreadsheet, Printer } from 'lucide-react'
import { Badge, Button, EmptyState, Input, Select, Spinner, Table } from '@/components/ui'
import { StatCard } from '@/components/payroll/StatCard'
import { currentMonth, monthLabel } from '@/components/payroll/payrollConstants'
import { printReport } from '@/components/payroll/payrollPrint'
import { usePayrollReport } from '@/hooks/usePayroll'
import { useStaffList } from '@/hooks/useStaff'
import { useToast } from '@/hooks/useToast'
import { payrollApi } from '@/services/api/payroll'
import { formatCurrencyPrecise } from '@/utils/format'

const PAYMENT_OPTIONS = [
  { value: '', label: 'Any payment status' },
  { value: 'unpaid', label: 'Unpaid' },
  { value: 'partially_paid', label: 'Partially paid' },
  { value: 'paid', label: 'Paid' },
]

const PAYMENT_VARIANT = { Paid: 'success', 'Partially paid': 'warning', Unpaid: 'info' }

export function PayrollReportsPanel({ initialPeriod }) {
  const toast = useToast()
  const [from, setFrom] = useState(initialPeriod ?? currentMonth())
  const [to, setTo] = useState(initialPeriod ?? currentMonth())
  const [staffUuid, setStaffUuid] = useState('')
  const [paymentStatus, setPaymentStatus] = useState('')
  const [exporting, setExporting] = useState(null)

  const staffQuery = useStaffList({ per_page: 100 })
  const staffOptions = [{ value: '', label: 'All staff' }, ...(staffQuery.data?.data ?? []).map((m) => ({ value: m.uuid, label: m.name }))]

  const validRange = from && to && from <= to
  const params = { from, to, staff_uuid: staffUuid || undefined, payment_status: paymentStatus || undefined }
  const query = usePayrollReport(validRange ? params : { from, to: from })
  const report = query.data
  const s = report?.summary

  const download = async (format) => {
    setExporting(format)
    try {
      await payrollApi.exportReport(params, format)
    } catch {
      toast.error('Export failed', 'Please try again.')
    } finally {
      setExporting(null)
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Input label="From month" type="month" value={from} onChange={(e) => setFrom(e.target.value)} />
        <Input label="To month" type="month" value={to} min={from} onChange={(e) => setTo(e.target.value)} error={!validRange ? 'Must not be before the start' : undefined} />
        <Select label="Staff" options={staffOptions} value={staffUuid} onChange={(e) => setStaffUuid(e.target.value)} />
        <Select label="Payment" options={PAYMENT_OPTIONS} value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value)} />
        <div className="flex items-end gap-2">
          <Button variant="outline" size="sm" leadingIcon={Printer} onClick={() => report && printReport(report)} disabled={!report || !validRange}>
            Print
          </Button>
          <Button variant="outline" size="sm" leadingIcon={Download} onClick={() => download('csv')} isLoading={exporting === 'csv'} disabled={!validRange}>
            CSV
          </Button>
          <Button variant="outline" size="sm" leadingIcon={FileSpreadsheet} onClick={() => download('xlsx')} isLoading={exporting === 'xlsx'} disabled={!validRange}>
            Excel
          </Button>
        </div>
      </div>

      {query.isLoading || !report ? (
        <Spinner />
      ) : (
        <>
          <p className="text-sm text-gray-500">
            {from === to ? monthLabel(from) : `${monthLabel(from)} – ${monthLabel(to)}`} · {s.payrolls} payroll{s.payrolls === 1 ? '' : 's'} · {s.staff_count} staff
          </p>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Total payroll expense (paid)" value={formatCurrencyPrecise(s.total_payroll_expense)} tone="success" />
            <StatCard label="Net payable" value={formatCurrencyPrecise(s.net_payable)} />
            <StatCard label="Remaining to pay" value={formatCurrencyPrecise(s.remaining)} tone="warning" />
            <StatCard label="Advances outstanding" value={formatCurrencyPrecise(report.advances.outstanding)} hint={`${formatCurrencyPrecise(report.advances.issued)} given in range`} />
            <StatCard label="Fixed salaries" value={formatCurrencyPrecise(s.fixed_salary)} />
            <StatCard label="Commission" value={formatCurrencyPrecise(s.commission)} />
            <StatCard label="Incentives" value={formatCurrencyPrecise(s.incentives)} hint={`+ ${formatCurrencyPrecise(s.other_earnings)} bonuses`} />
            <StatCard label="Deductions" value={formatCurrencyPrecise(s.total_deductions)} hint={`${formatCurrencyPrecise(s.advance_recovery)} advance recovery`} tone="danger" />
          </div>

          <div className="flex flex-wrap gap-2 text-sm text-gray-500">
            <Badge variant="success">{s.paid_count} paid</Badge>
            <Badge variant="warning">{s.partial_count} partially paid</Badge>
            <Badge variant="info">{s.unpaid_count} unpaid</Badge>
          </div>

          {report.rows.length === 0 ? (
            <EmptyState title="No payrolls in this range" description="Voided payrolls are not counted." />
          ) : (
            <Table>
              <Table.Head>
                <Table.Row>
                  <Table.HeaderCell>Month</Table.HeaderCell>
                  <Table.HeaderCell>Staff</Table.HeaderCell>
                  <Table.HeaderCell>Type</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Fixed</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Commission</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Incentive</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Bonus</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Deductions</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Net</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Paid</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Remaining</Table.HeaderCell>
                  <Table.HeaderCell>Payment</Table.HeaderCell>
                </Table.Row>
              </Table.Head>
              <Table.Body>
                {report.rows.map((r) => (
                  <Table.Row key={r.uuid}>
                    <Table.Cell>{monthLabel(r.period)}</Table.Cell>
                    <Table.Cell>
                      <div className="font-medium text-gray-900">{r.staff_name}</div>
                      <div className="font-mono text-xs text-gray-400">{r.staff_code}</div>
                    </Table.Cell>
                    <Table.Cell>{r.salary_type}</Table.Cell>
                    <Table.Cell className="text-right">{formatCurrencyPrecise(r.base)}</Table.Cell>
                    <Table.Cell className="text-right">{formatCurrencyPrecise(r.commission)}</Table.Cell>
                    <Table.Cell className="text-right">{formatCurrencyPrecise(r.incentive)}</Table.Cell>
                    <Table.Cell className="text-right">{formatCurrencyPrecise(r.other_earnings)}</Table.Cell>
                    <Table.Cell className="text-right text-red-600">{formatCurrencyPrecise(r.deductions)}</Table.Cell>
                    <Table.Cell className="text-right font-semibold text-gray-900">{formatCurrencyPrecise(r.net)}</Table.Cell>
                    <Table.Cell className="text-right">{formatCurrencyPrecise(r.paid)}</Table.Cell>
                    <Table.Cell className="text-right">{formatCurrencyPrecise(r.remaining)}</Table.Cell>
                    <Table.Cell>
                      <Badge variant={PAYMENT_VARIANT[r.payment_status] ?? 'default'}>{r.status === 'Approved' ? r.payment_status : r.status}</Badge>
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          )}
        </>
      )}
    </div>
  )
}
