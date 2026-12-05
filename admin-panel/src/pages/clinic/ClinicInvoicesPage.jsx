import { useState } from 'react'
import { Ban, Eye, Printer } from 'lucide-react'
import { Alert, Button, Card, Drawer, EmptyState, Input, Pagination, SearchBar, Select, SkeletonTable, Table } from '@/components/ui'
import { StatusBadge } from '@/components/clinic/ClinicCells'
import { words } from '@/utils/words'
import { printInvoice } from '@/components/clinic/printInvoice'
import { ClinicPageHeader, IconButton } from '@/pages/clinic/ClinicResourcePage'
import { useClinicAccess, useClinicList, useClinicMutation, useClinicRecord, useDebounced } from '@/hooks/useClinic'
import { useToast } from '@/hooks/useToast'
import { SaleReturnForm } from '@/components/clinic/SaleReturnForm'
import { clinicApi } from '@/services/api/clinic'
import { PAYMENT_METHODS } from '@/constants/clinic'
import { formatCurrencyPrecise, formatDateTime } from '@/utils/format'

const STATUSES = ['unpaid', 'partial', 'paid', 'void'].map((value) => ({ value, label: value === 'void' ? 'Cancelled' : words(value) }))

export function ClinicInvoicesPage() {
  const [page, setPage] = useState(1)
  const [term, setTerm] = useState('')
  const [status, setStatus] = useState('')
  const [open, setOpen] = useState(null)
  const search = useDebounced(term)
  const query = useClinicList('invoices', { page, search: search || undefined, 'filter[status]': status || undefined })
  const rows = query.data?.data ?? []
  const meta = query.data?.meta

  return (
    <div className="space-y-4">
      <ClinicPageHeader title="Invoices" hint="Every clinic bill. New ones are made in POS / Billing." />
      <Card>
        <Card.Body className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <SearchBar value={term} onChange={(v) => { setTerm(v); setPage(1) }} placeholder="Search number or patient…" className="sm:w-72" />
            <Select aria-label="Status" className="sm:w-44" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }} options={[{ value: '', label: 'All invoices' }, ...STATUSES]} />
          </div>
          {query.isError ? <Alert variant="danger">The invoices could not be loaded.</Alert> : query.isLoading ? <SkeletonTable rows={8} columns={6} /> : rows.length === 0 ? <EmptyState title="No invoices yet" /> : (
            <div className="overflow-x-auto">
              <Table>
                <Table.Head><Table.Row>{['Invoice', 'Patient', 'Date', 'Total', 'Due', 'Status', ''].map((h, i) => <Table.HeaderCell key={i}>{h}</Table.HeaderCell>)}</Table.Row></Table.Head>
                <Table.Body>
                  {rows.map((r) => (
                    <Table.Row key={r.uuid}>
                      <Table.Cell><button type="button" className="font-medium text-primary hover:underline" onClick={() => setOpen(r.uuid)}>{r.number}</button></Table.Cell>
                      <Table.Cell>{r.patient?.name ?? 'Walk-in'}</Table.Cell>
                      <Table.Cell><span className="whitespace-nowrap">{formatDateTime(r.issued_at)}</span></Table.Cell>
                      <Table.Cell>{formatCurrencyPrecise(r.total)}</Table.Cell>
                      <Table.Cell>{Number(r.remaining) > 0 ? formatCurrencyPrecise(r.remaining) : '—'}</Table.Cell>
                      <Table.Cell><StatusBadge status={r.status} /></Table.Cell>
                      <Table.Cell><div className="flex justify-end"><IconButton icon={Eye} label="Open" onClick={() => setOpen(r.uuid)} /></div></Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table>
            </div>
          )}
          {meta?.last_page > 1 && <Pagination currentPage={meta.current_page} totalPages={meta.last_page} onPageChange={setPage} />}
        </Card.Body>
      </Card>
      {open && <InvoiceDrawer uuid={open} onClose={() => setOpen(null)} />}
    </div>
  )
}

function InvoiceDrawer({ uuid, onClose }) {
  const toast = useToast()
  const { can, isAdmin, clinic } = useClinicAccess()
  const { data: invoice, isLoading } = useClinicRecord('invoices', uuid)
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState('cash')
  const [reason, setReason] = useState(null)
  const pay = useClinicMutation((v) => clinicApi.payInvoice(uuid, v))
  const cancel = useClinicMutation((v) => clinicApi.voidInvoice(uuid, v))
  const failed = (e) => toast.error('Not saved', Object.values(e.response?.data?.errors ?? {})[0]?.[0] ?? e.response?.data?.message ?? 'Please try again.')
  const due = Number(invoice?.remaining ?? 0)

  return (
    <Drawer isOpen onClose={onClose} size="lg" title={invoice?.number ?? 'Invoice'}>
      {isLoading || !invoice ? <SkeletonTable rows={4} columns={3} /> : (
        <div className="space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-semibold text-gray-900">{invoice.patient?.name ?? 'Walk-in'}</p>
              <p className="text-sm text-gray-500">{[invoice.patient?.mrn, formatDateTime(invoice.issued_at)].filter(Boolean).join(' · ')}</p>
              {invoice.void_reason && <p className="mt-1 text-sm text-red-600">Cancelled: {invoice.void_reason}</p>}
            </div>
            <StatusBadge status={invoice.status} />
          </div>
          <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200 px-4">
            {invoice.items.map((i, n) => <li key={n} className="flex justify-between gap-3 py-2.5 text-sm"><span>{i.description} <span className="text-gray-400">× {i.quantity}{i.returned_quantity > 0 ? ` (${i.returned_quantity} returned)` : ''}</span></span><span className="tabular-nums">{formatCurrencyPrecise(i.amount)}</span></li>)}
          </ul>
          <dl className="space-y-1 text-sm">
            {[['Subtotal', invoice.subtotal], ['Discount', invoice.discount], ...(Number(invoice.tax) > 0 ? [['Tax', invoice.tax]] : []), ['Total', invoice.total], ...(Number(invoice.returned_amount) > 0 ? [['Returned', invoice.returned_amount]] : []), ['Paid', invoice.paid_amount], ['Due', invoice.remaining]].map(([label, value]) => <div key={label} className={`flex justify-between ${label === 'Total' ? 'text-base font-bold' : 'text-gray-600'}`}><dt>{label}</dt><dd className="tabular-nums">{formatCurrencyPrecise(value)}</dd></div>)}
          </dl>
          <Button variant="outline" leadingIcon={Printer} className="w-full" onClick={() => printInvoice(invoice, clinic)}>Print</Button>

          {due > 0 && can('billing', 'manage') && (
            <form className="grid grid-cols-2 gap-3 rounded-xl bg-primary-tint/60 p-4" onSubmit={(e) => { e.preventDefault(); pay.mutate({ amount: amount || due, method }, { onSuccess: () => { toast.success('Payment recorded'); setAmount('') }, onError: failed }) }}>
              <Input label="Take payment" type="number" step="0.01" min="0.01" max={due} placeholder={due.toFixed(2)} value={amount} onChange={(e) => setAmount(e.target.value)} />
              <Select label="Method" value={method} onChange={(e) => setMethod(e.target.value)} options={PAYMENT_METHODS} />
              <Button type="submit" className="col-span-2" isLoading={pay.isPending}>Receive {formatCurrencyPrecise(amount || due)}</Button>
            </form>
          )}

          {invoice.payments.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-gray-900">Payments</h3>
              <ul className="mt-2 divide-y divide-gray-100 text-sm">
                {invoice.payments.map((p) => <li key={p.uuid} className="flex justify-between py-2"><span>{words(p.method)} <span className="text-gray-500">{formatDateTime(p.paid_at)}</span></span><span className={p.kind === 'refund' ? 'text-red-600' : ''}>{p.kind === 'refund' ? '−' : ''}{formatCurrencyPrecise(p.amount)}</span></li>)}
              </ul>
            </div>
          )}

          {/* Returns move stock and money: the clinic admin or pharmacist. */}
          {invoice.status !== 'void' && can('billing', 'manage') && can('products', 'manage') && <SaleReturnForm invoice={invoice} />}

          {isAdmin && invoice.status !== 'void' && (reason === null ? (
            <Button variant="ghost" leadingIcon={Ban} className="text-red-600" onClick={() => setReason('')}>Cancel this invoice…</Button>
          ) : (
            <form className="space-y-3 rounded-xl border border-red-200 p-4" onSubmit={(e) => { e.preventDefault(); cancel.mutate({ reason }, { onSuccess: () => toast.success('Invoice cancelled'), onError: failed }) }}>
              <p className="text-sm text-gray-600">Stock is put back, unused packages are cancelled and money taken is recorded as refunded.</p>
              <Input label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} />
              <div className="flex gap-2"><Button type="button" variant="outline" onClick={() => setReason(null)}>Keep it</Button><Button type="submit" variant="danger" disabled={reason.trim().length < 3} isLoading={cancel.isPending}>Cancel invoice</Button></div>
            </form>
          ))}
        </div>
      )}
    </Drawer>
  )
}
