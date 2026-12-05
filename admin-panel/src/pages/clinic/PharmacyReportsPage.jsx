import { useState } from 'react'
import { Download } from 'lucide-react'
import { Alert, Button, Card, Input, Select, SkeletonTable } from '@/components/ui'
import { ClinicPageHeader } from '@/pages/clinic/ClinicResourcePage'
import { useClinicQuery } from '@/hooks/useClinic'
import { clinicApi } from '@/services/api/clinic'
import { formatCurrency, formatDate, formatNumber } from '@/utils/format'

const REPORTS = [
  ['stock', 'Current stock', false], ['stock-by-category', 'Stock by category', false], ['stock-by-batch', 'Stock by batch', false],
  ['low-stock', 'Low stock', false], ['expiring', 'Expiring soon', false], ['expired', 'Expired stock', false], ['valuation', 'Stock valuation', false],
  ['purchases', 'Purchases', true], ['purchase-returns', 'Returns to suppliers', true], ['supplier-outstanding', 'Owed to suppliers', false],
  ['sales', 'Medicine sales', true], ['dispensing', 'Dispensed on prescription', true], ['sales-returns', 'Returns from patients', true],
  ['profitability', 'Profit by item', true], ['daily-sales', 'Daily sales', true], ['monthly-sales', 'Monthly sales', true], ['movements', 'Stock movements', true],
]
const localDate = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)

function show(value, as) {
  if (value === null || value === undefined || value === '') return '—'
  if (as === 'money') return formatCurrency(value)
  if (as === 'number') return formatNumber(value)
  if (as === 'date') return formatDate(value)
  return String(value)
}

/** A report as a CSV file, the figures as they are (for Excel). */
function download(report, name) {
  const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const lines = [report.columns.map((c) => cell(c.label)).join(','), ...report.rows.map((r) => report.columns.map((c) => cell(r[c.key])).join(','))]
  const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: `${name}.csv` })
  a.click()
  URL.revokeObjectURL(url)
}

/** The pharmacy's 17 reports, each from the records: stock and batches, purchases, sales, returns, profit. */
export function PharmacyReportsPage() {
  const [type, setType] = useState('stock')
  const [range, setRange] = useState(() => ({ from: localDate(new Date(new Date().getFullYear(), new Date().getMonth(), 1)), to: localDate(new Date()) }))
  const [days, setDays] = useState('30')
  const dated = REPORTS.find(([t]) => t === type)?.[2]
  const params = { ...(dated ? range : {}), ...(type === 'expiring' ? { days } : {}) }
  const report = useClinicQuery('pharmacy-report', () => clinicApi.pharmacyReport(type, params), { params: { type, ...params } })
  const data = report.data

  return (
    <div className="space-y-4">
      <ClinicPageHeader title="Pharmacy reports" hint="Every figure from the records: batches, purchases, bills and returns.">
        {data && data.rows.length > 0 && (
          <Button variant="outline" leadingIcon={Download} onClick={() => download(data, `${type}-${range.from}-${range.to}`)}>
            Download CSV
          </Button>
        )}
      </ClinicPageHeader>
      <Card className="space-y-4 p-4">
        <div className="flex flex-wrap items-end gap-3">
          <Select className="sm:max-w-[16rem]" label="Report" value={type} onChange={(e) => setType(e.target.value)} options={REPORTS.map(([value, label]) => ({ value, label }))} />
          {dated && (
            <>
              <div className="w-40"><Input label="From" type="date" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} /></div>
              <div className="w-40"><Input label="To" type="date" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} /></div>
            </>
          )}
          {type === 'expiring' && <div className="w-32"><Input label="Within (days)" type="number" min="1" max="365" value={days} onChange={(e) => setDays(e.target.value)} /></div>}
        </div>
        {report.isError ? (
          <Alert variant="danger">The report could not be loaded.</Alert>
        ) : report.isLoading || !data ? (
          <SkeletonTable />
        ) : (
          <div className="overflow-x-auto">
            <h2 className="mb-2 text-sm font-semibold text-gray-900">{data.title}</h2>
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-gray-500">
                <tr className="border-b border-gray-200">
                  {data.columns.map((c) => (
                    <th key={c.key} className={`whitespace-nowrap py-2 pr-3 ${c.as === 'money' || c.as === 'number' ? 'text-right' : ''}`}>{c.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {data.rows.map((r, i) => (
                  <tr key={i}>
                    {data.columns.map((c) => (
                      <td key={c.key} className={`py-2 pr-3 ${c.as === 'money' || c.as === 'number' ? 'text-right tabular-nums' : ''} ${c.key === 'status' && /Expired|Out/.test(r[c.key]) ? 'text-red-600' : ''}`}>{show(r[c.key], c.as)}</td>
                    ))}
                  </tr>
                ))}
                {data.rows.length === 0 && (
                  <tr>
                    <td colSpan={data.columns.length} className="py-6 text-center text-gray-500">Nothing to show for these dates.</td>
                  </tr>
                )}
              </tbody>
              {data.rows.length > 0 && Object.keys(data.totals).length > 0 && (
                <tfoot>
                  <tr className="border-t-2 border-gray-300 font-semibold">
                    {data.columns.map((c, i) => (
                      <td key={c.key} className={`py-2 pr-3 ${c.as === 'money' || c.as === 'number' ? 'text-right tabular-nums' : ''}`}>{i === 0 ? 'Total' : c.key in data.totals ? show(data.totals[c.key], c.as) : ''}</td>
                    ))}
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
