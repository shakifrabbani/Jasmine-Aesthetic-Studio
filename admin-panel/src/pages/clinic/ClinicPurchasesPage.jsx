import { useMemo, useState } from 'react'
import { Plus, Trash2, Truck } from 'lucide-react'
import { Badge, Button, Card, Drawer, EmptyState, Input, Pagination, SearchBar, Select, SkeletonTable } from '@/components/ui'
import { ClinicPageHeader } from '@/pages/clinic/ClinicResourcePage'
import { useClinicAccess, useClinicLookup, useClinicMutation, useClinicQuery, useDebounced } from '@/hooks/useClinic'
import { useToast } from '@/hooks/useToast'
import { clinicApi } from '@/services/api/clinic'
import { formatCurrency, formatDate } from '@/utils/format'

const METHODS = [{ value: 'cash', label: 'Cash' }, { value: 'bank_transfer', label: 'Bank transfer' }, { value: 'card', label: 'Card' }, { value: 'online', label: 'Online' }]
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)
const firstError = (e) => Object.values(e.response?.data?.errors ?? {})[0]?.[0] ?? e.response?.data?.message ?? 'Please try again.'
const key = () => (crypto.randomUUID ? crypto.randomUUID() : `po-${Date.now()}-${Math.random().toString(36).slice(2)}`)

/**
 * The pharmacy's purchases: a supplier's invoice received into stock. Each line is bought in a pack (a box
 * of 100) or by the base unit, and becomes a batch with its number and expiry; 10 boxes of 100 = 1,000
 * tablets, at what one tablet cost after the line's discount and tax. Payments to the supplier and stock
 * sent back to them are recorded on the purchase.
 */
export function ClinicPurchasesPage() {
  const { can } = useClinicAccess()
  const mayManage = can('products', 'manage')
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [supplier, setSupplier] = useState('')
  const [creating, setCreating] = useState(false)
  const [open, setOpen] = useState(null)
  const term = useDebounced(search)
  const params = { page, per_page: 15, search: term || undefined, supplier: supplier || undefined }
  const list = useClinicQuery('purchases', () => clinicApi.purchases(params), { params })
  const { data: suppliers = [] } = useClinicLookup('suppliers')
  const rows = list.data?.data ?? []

  return (
    <div className="space-y-4">
      <ClinicPageHeader title="Purchases" hint="Supplier invoices received into stock, batch by batch.">
        {mayManage && (
          <Button leadingIcon={Plus} onClick={() => setCreating(true)}>
            New purchase
          </Button>
        )}
      </ClinicPageHeader>
      <Card className="space-y-4 p-4">
        <div className="flex flex-wrap gap-3">
          <div className="min-w-[16rem] flex-1">
            <SearchBar value={search} onChange={(v) => { setSearch(v); setPage(1) }} placeholder="Search purchase, supplier invoice or supplier…" />
          </div>
          <Select className="sm:max-w-[14rem]" value={supplier} onChange={(e) => { setSupplier(e.target.value); setPage(1) }} options={[{ value: '', label: 'All suppliers' }, ...suppliers.map((s) => ({ value: s.uuid, label: s.name }))]} />
        </div>
        {list.isLoading ? (
          <SkeletonTable />
        ) : rows.length === 0 ? (
          <EmptyState icon={Truck} title="No purchases yet" description={mayManage ? 'Record a supplier invoice with New purchase: its medicines go into stock as batches.' : 'Purchases appear here when they are received.'} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-gray-500">
                <tr className="border-b border-gray-200">
                  <th className="py-2 pr-3">Purchase</th>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Supplier</th>
                  <th className="py-2 pr-3 text-right">Lines</th>
                  <th className="py-2 pr-3 text-right">Total</th>
                  <th className="py-2 pr-3 text-right">Paid</th>
                  <th className="py-2 text-right">Owed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {rows.map((p) => (
                  <tr key={p.uuid} className="cursor-pointer hover:bg-primary-tint/40" onClick={() => setOpen(p.uuid)}>
                    <td className="py-2.5 pr-3">
                      <span className="font-medium text-gray-900">{p.number}</span>
                      {p.supplier_invoice_no && <span className="block text-xs text-gray-500">Inv. {p.supplier_invoice_no}</span>}
                    </td>
                    <td className="py-2.5 pr-3">{formatDate(p.purchased_on)}</td>
                    <td className="py-2.5 pr-3">{p.supplier?.name}</td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">{p.items_count}</td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">
                      {formatCurrency(p.total)}
                      {Number(p.returned_amount) > 0 && <span className="block text-xs text-gray-500">− {formatCurrency(p.returned_amount)} returned</span>}
                    </td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">{formatCurrency(p.paid_amount)}</td>
                    <td className="py-2.5 text-right">{p.due > 0 ? <Badge variant="warning">{formatCurrency(p.due)}</Badge> : <Badge variant="success">Settled</Badge>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {list.data?.meta && list.data.meta.last_page > 1 && <Pagination currentPage={page} totalPages={list.data.meta.last_page} onPageChange={setPage} />}
      </Card>
      {creating && <NewPurchase suppliers={suppliers} onClose={() => setCreating(false)} onSaved={(p) => { setCreating(false); setOpen(p.uuid) }} />}
      {open && <PurchaseDrawer uuid={open} mayManage={mayManage} onClose={() => setOpen(null)} />}
    </div>
  )
}

const blankLine = () => ({ product_uuid: '', unit_uuid: '', packages: '1', price_per_package: '', discount: '', tax: '', batch_number: '', manufactured_on: '', expires_on: '' })

function NewPurchase({ suppliers, onClose, onSaved }) {
  const toast = useToast()
  const { data: products = [] } = useClinicLookup('products')
  const [form, setForm] = useState({ supplier_uuid: '', supplier_invoice_no: '', purchased_on: today(), notes: '', paid_amount: '', method: 'cash' })
  const [lines, setLines] = useState([blankLine()])
  const [error, setError] = useState(null)
  const [idempotency] = useState(key)
  const save = useClinicMutation((v) => clinicApi.createPurchase(v))
  const byUuid = useMemo(() => new Map(products.map((p) => [p.uuid, p])), [products])
  const sorted = [...products].sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type === 'pharmacy' ? -1 : 1))

  const computed = lines.map((l) => {
    const product = byUuid.get(l.product_uuid)
    const pack = product?.units?.find((u) => u.uuid === l.unit_uuid)
    const per = pack?.base_quantity ?? 1
    const base = (Number(l.packages) || 0) * per
    const total = (Number(l.price_per_package) || 0) * (Number(l.packages) || 0) - (Number(l.discount) || 0) + (Number(l.tax) || 0)
    return { product, pack, per, base, total, costPerBase: base > 0 ? total / base : 0 }
  })
  const grand = computed.reduce((s, c) => s + c.total, 0)
  const setLine = (i, patch) => setLines((all) => all.map((l, j) => (j === i ? { ...l, ...patch } : l)))
  const pickProduct = (i, uuid) => {
    const product = byUuid.get(uuid)
    // Bought in its purchase pack by default (or its largest), at that pack's purchase price if set.
    const pack = product?.units?.find((u) => u.is_purchase_unit) ?? [...(product?.units ?? [])].sort((a, b) => b.base_quantity - a.base_quantity)[0]
    const price = pack?.cost_price ?? (product?.cost_price != null ? Number(product.cost_price) * (pack?.base_quantity ?? 1) : '')
    setLine(i, { product_uuid: uuid, unit_uuid: pack?.uuid ?? '', price_per_package: price === '' ? '' : String(price) })
  }

  const submit = (e) => {
    e.preventDefault()
    setError(null)
    save.mutate(
      {
        idempotency_key: idempotency,
        ...form,
        paid_amount: form.paid_amount === '' ? 0 : Number(form.paid_amount),
        method: Number(form.paid_amount) > 0 ? form.method : null,
        items: lines.map((l) => ({
          product_uuid: l.product_uuid, unit_uuid: l.unit_uuid || null, packages: Number(l.packages), price_per_package: Number(l.price_per_package || 0),
          discount: Number(l.discount || 0), tax: Number(l.tax || 0), batch_number: l.batch_number, manufactured_on: l.manufactured_on || null, expires_on: l.expires_on || null,
        })),
      },
      { onSuccess: (p) => { toast.success(`Purchase ${p.number} received`); onSaved(p) }, onError: (err) => setError(firstError(err)) },
    )
  }

  return (
    <Drawer isOpen onClose={onClose} size="xl" title="New purchase"
      footer={<div className="flex items-center justify-end gap-3"><span className="mr-auto text-sm text-gray-600">Total {formatCurrency(grand)}</span><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" form="purchase-form" isLoading={save.isPending}>Receive into stock</Button></div>}
    >
      <form id="purchase-form" onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Select label="Supplier *" value={form.supplier_uuid} onChange={(e) => setForm({ ...form, supplier_uuid: e.target.value })} options={[{ value: '', label: suppliers.length ? 'Choose…' : 'Add a supplier first' }, ...suppliers.map((s) => ({ value: s.uuid, label: s.name }))]} />
          <Input label="Supplier's invoice no." value={form.supplier_invoice_no} onChange={(e) => setForm({ ...form, supplier_invoice_no: e.target.value })} />
          <Input label="Date *" type="date" max={today()} value={form.purchased_on} onChange={(e) => setForm({ ...form, purchased_on: e.target.value })} />
        </div>

        {lines.map((l, i) => {
          const c = computed[i]
          const base = c.product?.base_unit ?? 'unit'
          return (
            <div key={i} className="rounded-xl border border-gray-200 bg-gray-50/60 p-3">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
                <div className="col-span-2">
                  <Select label="Medicine / product *" value={l.product_uuid} onChange={(e) => pickProduct(i, e.target.value)} options={[{ value: '', label: 'Choose…' }, ...sorted.map((p) => ({ value: p.uuid, label: `${p.name}${p.strength ? ` ${p.strength}` : ''}` }))]} />
                </div>
                <Select label="Bought in" value={l.unit_uuid} onChange={(e) => setLine(i, { unit_uuid: e.target.value })} options={[{ value: '', label: `${base}s` }, ...(c.product?.units ?? []).map((u) => ({ value: u.uuid, label: `${u.name} of ${u.base_quantity}` }))]} />
                <Input label={`${c.pack?.name ?? base}s *`} type="number" min="1" value={l.packages} onChange={(e) => setLine(i, { packages: e.target.value })} />
                <Input label={`Price per ${c.pack?.name ?? base} *`} type="number" min="0" step="0.01" value={l.price_per_package} onChange={(e) => setLine(i, { price_per_package: e.target.value })} />
                <div className="flex items-end justify-end">
                  {lines.length > 1 && (
                    <button type="button" onClick={() => setLines((all) => all.filter((_, j) => j !== i))} className="rounded-md p-2.5 text-gray-400 hover:bg-red-50 hover:text-red-600" aria-label="Remove this line">
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
                <Input label="Batch number *" value={l.batch_number} onChange={(e) => setLine(i, { batch_number: e.target.value })} />
                <Input label="Made on" type="date" max={today()} value={l.manufactured_on} onChange={(e) => setLine(i, { manufactured_on: e.target.value })} />
                <Input label={c.product?.type === 'product' ? 'Expires' : 'Expires *'} type="date" min={form.purchased_on} value={l.expires_on} onChange={(e) => setLine(i, { expires_on: e.target.value })} />
                <Input label="Discount (PKR)" type="number" min="0" step="0.01" value={l.discount} onChange={(e) => setLine(i, { discount: e.target.value })} />
                <Input label="Tax (PKR)" type="number" min="0" step="0.01" value={l.tax} onChange={(e) => setLine(i, { tax: e.target.value })} />
              </div>
              {c.product && (
                <p className="mt-2 text-xs text-gray-600">
                  {l.packages || 0} {c.pack?.name ?? base}
                  {c.pack ? ` × ${c.per}` : ''} = <strong>{c.base} {base}s</strong> into stock · line {formatCurrency(c.total)} · {formatCurrency(c.costPerBase)} per {base}
                  {c.product.price != null && c.costPerBase > Number(c.product.price) && <span className="ml-2 text-amber-700">Costs more than it sells for ({formatCurrency(c.product.price)}).</span>}
                </p>
              )}
            </div>
          )
        })}
        <Button variant="outline" size="sm" leadingIcon={Plus} onClick={() => setLines((all) => [...all, blankLine()])}>
          Add a line
        </Button>

        <div className="grid grid-cols-1 gap-3 border-t border-gray-200 pt-4 sm:grid-cols-3">
          <Input label="Paid now (PKR)" type="number" min="0" step="0.01" placeholder="0: pay later" value={form.paid_amount} onChange={(e) => setForm({ ...form, paid_amount: e.target.value })} />
          <Select label="How" value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })} options={METHODS} />
          <Input label="Notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </form>
    </Drawer>
  )
}

function PurchaseDrawer({ uuid, mayManage, onClose }) {
  const toast = useToast()
  const purchase = useClinicQuery('purchase', () => clinicApi.purchase(uuid), { params: uuid })
  const [pay, setPay] = useState({ amount: '', method: 'bank_transfer', reference: '' })
  const [back, setBack] = useState({})
  const [reason, setReason] = useState('')
  const [error, setError] = useState(null)
  const payment = useClinicMutation((v) => clinicApi.payPurchase(uuid, v))
  const returning = useClinicMutation((v) => clinicApi.returnPurchase(uuid, v))
  const p = purchase.data

  const submitPay = (e) => {
    e.preventDefault()
    setError(null)
    payment.mutate({ ...pay, amount: Number(pay.amount) }, { onSuccess: () => { toast.success('Payment recorded'); setPay({ amount: '', method: pay.method, reference: '' }) }, onError: (err) => setError(firstError(err)) })
  }
  const submitReturn = (e) => {
    e.preventDefault()
    setError(null)
    const items = Object.entries(back).filter(([, q]) => Number(q) > 0).map(([id, q]) => ({ purchase_item_id: Number(id), base_quantity: Number(q) }))
    returning.mutate({ reason, items }, { onSuccess: () => { toast.success('Returned to the supplier'); setBack({}); setReason('') }, onError: (err) => setError(firstError(err)) })
  }

  return (
    <Drawer isOpen onClose={onClose} size="xl" title={p ? `${p.number} — ${p.supplier?.name}` : 'Purchase'}>
      {!p ? (
        <SkeletonTable />
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[['Date', formatDate(p.purchased_on)], ['Supplier invoice', p.supplier_invoice_no || '—'], ['Total', formatCurrency(p.total)], ['Owed', formatCurrency(p.due)]].map(([label, value]) => (
              <div key={label} className="rounded-lg border border-gray-200 p-3">
                <p className="text-xs text-gray-500">{label}</p>
                <p className="mt-0.5 font-semibold text-gray-900">{value}</p>
              </div>
            ))}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-gray-500">
                <tr className="border-b border-gray-200">
                  <th className="py-2 pr-3">Item</th>
                  <th className="py-2 pr-3">Batch</th>
                  <th className="py-2 pr-3 text-right">Bought</th>
                  <th className="py-2 pr-3 text-right">Amount</th>
                  <th className="py-2 pr-3 text-right">Per unit</th>
                  {mayManage && <th className="py-2 text-right">Send back ({'base units'})</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {p.items.map((it) => {
                  const returnable = Math.min(it.base_quantity - it.returned_base_quantity, it.batch?.quantity ?? 0)
                  return (
                    <tr key={it.id}>
                      <td className="py-2 pr-3 font-medium text-gray-900">{it.product.name}</td>
                      <td className="py-2 pr-3">
                        {it.batch_number}
                        {it.expires_on && <span className="block text-xs text-gray-500">exp. {formatDate(it.expires_on)}</span>}
                      </td>
                      <td className="py-2 pr-3 text-right tabular-nums">
                        {it.packages} {it.unit_name}
                        <span className="block text-xs text-gray-500">= {it.base_quantity} {it.product.base_unit}s{it.returned_base_quantity > 0 ? `, ${it.returned_base_quantity} returned` : ''}</span>
                      </td>
                      <td className="py-2 pr-3 text-right tabular-nums">{formatCurrency(it.amount)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{formatCurrency(it.cost_per_base)}</td>
                      {mayManage && (
                        <td className="py-2 text-right">
                          <input type="number" min="0" max={returnable} disabled={returnable <= 0} value={back[it.id] ?? ''} onChange={(e) => setBack({ ...back, [it.id]: e.target.value })} className="h-9 w-24 rounded-lg border border-gray-300 px-2 text-right text-sm disabled:bg-gray-100" aria-label={`Send back of ${it.product.name}`} placeholder={returnable > 0 ? `≤ ${returnable}` : '—'} />
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {mayManage && Object.values(back).some((q) => Number(q) > 0) && (
            <form onSubmit={submitReturn} className="flex flex-wrap items-end gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3">
              <div className="min-w-[16rem] flex-1">
                <Input label="Why it goes back *" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Damaged in transit, near expiry" />
              </div>
              <Button type="submit" variant="outline" isLoading={returning.isPending}>Return to the supplier</Button>
            </form>
          )}

          {mayManage && p.due > 0 && (
            <form onSubmit={submitPay} className="grid grid-cols-1 gap-3 rounded-xl border border-gray-200 p-3 sm:grid-cols-4">
              <Input label="Pay the supplier (PKR)" type="number" min="0" step="0.01" max={p.due} value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} placeholder={`Up to ${p.due}`} />
              <Select label="How" value={pay.method} onChange={(e) => setPay({ ...pay, method: e.target.value })} options={METHODS} />
              <Input label="Reference" value={pay.reference} onChange={(e) => setPay({ ...pay, reference: e.target.value })} />
              <div className="flex items-end">
                <Button type="submit" className="w-full" isLoading={payment.isPending} disabled={!Number(pay.amount)}>Record payment</Button>
              </div>
            </form>
          )}
          {error && <p className="text-sm text-red-600">{error}</p>}

          {(p.payments.length > 0 || p.returns.length > 0) && (
            <div className="grid gap-4 sm:grid-cols-2">
              <List title="Payments" rows={p.payments.map((x) => [`${formatDate(x.paid_on)} · ${x.method.replace('_', ' ')}${x.reference ? ` · ${x.reference}` : ''}`, formatCurrency(x.amount)])} />
              <List title="Returned to the supplier" rows={p.returns.map((x) => [`${x.number} · ${formatDate(x.returned_on)} · ${x.reason}`, formatCurrency(x.total)])} />
            </div>
          )}
        </div>
      )}
    </Drawer>
  )
}

function List({ title, rows }) {
  return (
    <section>
      <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
      <dl className="mt-2 divide-y divide-gray-100 text-sm">
        {rows.map(([k, v], i) => (
          <div key={i} className="flex justify-between gap-3 py-2">
            <dt className="text-gray-600">{k}</dt>
            <dd className="font-medium tabular-nums">{v}</dd>
          </div>
        ))}
        {rows.length === 0 && <p className="py-2 text-gray-500">None.</p>}
      </dl>
    </section>
  )
}
