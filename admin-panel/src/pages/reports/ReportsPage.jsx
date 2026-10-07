import { useMemo, useState } from 'react'
import { Download } from 'lucide-react'
import { Card, Select, Button, Spinner, EmptyState } from '@/components/ui'
import { useReport, useExportReport } from '@/hooks/useReports'
import { useStaffList } from '@/hooks/useStaff'
import { useServicesList } from '@/hooks/useServices'
import { useCustomersList } from '@/hooks/useCustomers'
import { formatCurrencyPrecise } from '@/utils/format'

const REPORT_TYPES = [
  { value: 'revenue', label: 'Revenue Report' },
  { value: 'appointments', label: 'Appointment Report' },
  { value: 'customers', label: 'Customer Report' },
  { value: 'staff-performance', label: 'Staff Performance' },
  { value: 'service-performance', label: 'Service Performance' },
  { value: 'expenses', label: 'Expense Report' },
  { value: 'payments', label: 'Payment Report' },
  { value: 'profit-loss', label: 'Profit/Loss Report' },
  { value: 'coupons', label: 'Coupon Report' },
]

const PAYMENT_METHOD_OPTIONS = [
  { value: '', label: 'All methods' },
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card' },
  { value: 'bank_transfer', label: 'Bank Transfer' },
  { value: 'online', label: 'Online Payment' },
]

function Rows({ headers, rows }) {
  if (!rows.length) return <EmptyState title="No data for this range" />
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b border-gray-100 text-left text-xs uppercase text-gray-400">
          {headers.map((h) => <th key={h} className="pb-2">{h}</th>)}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={i} className="border-b border-gray-50">
            {row.map((cell, j) => <td key={j} className="py-2">{cell}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function reportTable(type, data) {
  if (!data) return { headers: [], rows: [] }

  switch (type) {
    case 'revenue':
      return { headers: ['Date', 'Revenue', 'Bookings'], rows: data.by_day.map((r) => [r.date, formatCurrencyPrecise(r.revenue), r.bookings]) }
    case 'appointments':
      return { headers: ['Status', 'Count'], rows: Object.entries(data.by_status).map(([status, count]) => [status, count]) }
    case 'customers':
      return { headers: ['Name', 'Phone', 'Visits', 'Total Spent'], rows: data.customers.map((c) => [c.name, c.phone, c.visits, formatCurrencyPrecise(c.total_spent)]) }
    case 'staff-performance':
      return { headers: ['Name', 'Designation', 'Bookings', 'Revenue'], rows: data.staff.map((s) => [s.name, s.designation ?? '—', s.bookings, formatCurrencyPrecise(s.revenue)]) }
    case 'service-performance':
      return { headers: ['Name', 'Category', 'Bookings', 'Revenue'], rows: data.services.map((s) => [s.name, s.category ?? '—', s.bookings, formatCurrencyPrecise(s.revenue)]) }
    case 'expenses':
      return { headers: ['Category', 'Count', 'Total'], rows: data.by_category.map((e) => [e.category, e.count, formatCurrencyPrecise(e.total)]) }
    case 'payments':
      return { headers: ['Method', 'Status', 'Count', 'Total'], rows: data.by_method.map((p) => [p.method, p.status, p.count, formatCurrencyPrecise(p.total)]) }
    case 'profit-loss':
      return { headers: ['Metric', 'Amount'], rows: [['Revenue', formatCurrencyPrecise(data.revenue)], ['Expenses', formatCurrencyPrecise(data.expenses)], ['Profit', formatCurrencyPrecise(data.profit)]] }
    case 'coupons':
      return { headers: ['Code', 'Redemptions', 'Total Discount'], rows: data.coupons.map((c) => [c.code, c.redemptions, formatCurrencyPrecise(c.total_discount)]) }
    default:
      return { headers: [], rows: [] }
  }
}

export function ReportsPage() {
  const [type, setType] = useState('revenue')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [staffUuid, setStaffUuid] = useState('')
  const [serviceUuid, setServiceUuid] = useState('')
  const [customerUuid, setCustomerUuid] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('')

  const { data: staffPage } = useStaffList({ per_page: 100 })
  const { data: servicesPage } = useServicesList({ per_page: 100 })
  const { data: customersPage } = useCustomersList({ per_page: 100 })
  const exportReport = useExportReport()

  const filters = useMemo(
    () => ({
      date_from: dateFrom || undefined,
      date_to: dateTo || undefined,
      staff_uuid: staffUuid || undefined,
      service_uuid: serviceUuid || undefined,
      customer_uuid: customerUuid || undefined,
      payment_method: paymentMethod || undefined,
    }),
    [dateFrom, dateTo, staffUuid, serviceUuid, customerUuid, paymentMethod],
  )

  const report = useReport(type, filters)
  const { headers, rows } = reportTable(type, report.data)

  const showStaffFilter = ['revenue', 'appointments', 'customers', 'staff-performance'].includes(type)
  const showServiceFilter = ['revenue', 'appointments', 'customers', 'service-performance'].includes(type)
  const showCustomerFilter = ['revenue', 'appointments'].includes(type)
  const showPaymentMethodFilter = type === 'payments'

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Reports</h1>
        <p className="mt-1 text-sm text-gray-500">Generate and export detailed business reports</p>
      </div>

      <Card>
        <Card.Body className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-56">
              <Select label="Report" options={REPORT_TYPES} value={type} onChange={(e) => setType(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">From</label>
              <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="h-10 rounded-lg border border-gray-300 px-3 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">To</label>
              <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="h-10 rounded-lg border border-gray-300 px-3 text-sm" />
            </div>
            {showStaffFilter && (
              <div className="w-48">
                <Select
                  label="Staff"
                  options={[{ value: '', label: 'All staff' }, ...(staffPage?.data ?? []).map((s) => ({ value: s.uuid, label: s.name }))]}
                  value={staffUuid}
                  onChange={(e) => setStaffUuid(e.target.value)}
                />
              </div>
            )}
            {showServiceFilter && (
              <div className="w-48">
                <Select
                  label="Service"
                  options={[{ value: '', label: 'All services' }, ...(servicesPage?.data ?? []).map((s) => ({ value: s.uuid, label: s.name }))]}
                  value={serviceUuid}
                  onChange={(e) => setServiceUuid(e.target.value)}
                />
              </div>
            )}
            {showCustomerFilter && (
              <div className="w-48">
                <Select
                  label="Customer"
                  options={[{ value: '', label: 'All customers' }, ...(customersPage?.data ?? []).map((c) => ({ value: c.uuid, label: c.name }))]}
                  value={customerUuid}
                  onChange={(e) => setCustomerUuid(e.target.value)}
                />
              </div>
            )}
            {showPaymentMethodFilter && (
              <div className="w-48">
                <Select label="Payment Method" options={PAYMENT_METHOD_OPTIONS} value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} />
              </div>
            )}

            <div className="ml-auto flex gap-2">
              <Button variant="outline" size="sm" leadingIcon={Download} onClick={() => exportReport.mutate({ type, format: 'csv', filters })} isLoading={exportReport.isPending}>
                CSV
              </Button>
              <Button variant="outline" size="sm" leadingIcon={Download} onClick={() => exportReport.mutate({ type, format: 'xlsx', filters })} isLoading={exportReport.isPending}>
                Excel
              </Button>
              <Button variant="outline" size="sm" leadingIcon={Download} onClick={() => exportReport.mutate({ type, format: 'pdf', filters })} isLoading={exportReport.isPending}>
                PDF
              </Button>
              <Button variant="outline" size="sm" onClick={() => window.print()}>
                Print
              </Button>
            </div>
          </div>

          {report.isLoading ? (
            <div className="flex justify-center py-10"><Spinner /></div>
          ) : (
            <Rows headers={headers} rows={rows} />
          )}
        </Card.Body>
      </Card>
    </div>
  )
}
