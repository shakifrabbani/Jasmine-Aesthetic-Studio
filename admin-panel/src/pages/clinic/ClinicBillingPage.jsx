import { useState } from 'react'
import { Minus, Plus, Printer, Search, ShoppingCart, Trash2 } from 'lucide-react'
import { Button, Checkbox, EmptyState, Input, Modal, Select, Tabs } from '@/components/ui'
import { PatientPicker } from '@/components/clinic/ClinicForm'
import { ClinicPageHeader } from '@/pages/clinic/ClinicResourcePage'
import { useClinicAccess, useClinicLookup, useClinicMutation } from '@/hooks/useClinic'
import { useToast } from '@/hooks/useToast'
import { clinicApi } from '@/services/api/clinic'
import { PAYMENT_METHODS } from '@/constants/clinic'
import { printInvoice } from '@/components/clinic/printInvoice'
import { formatCurrencyPrecise } from '@/utils/format'
import { priceLabel } from '@/utils/pricing'

const TABS = [
  { value: 'treatments', label: 'Treatments' },
  { value: 'packages', label: 'Packages' },
  { value: 'products', label: 'Products' },
  { value: 'pharmacy', label: 'Pharmacy' },
  { value: 'other', label: 'Consultation / other' },
]
const KIND = { treatments: 'treatment', packages: 'package', products: 'product', pharmacy: 'product' }
const paisa = (value) => Math.round(Number(value || 0) * 100)
const newKey = () => crypto.randomUUID()

/** The price of a treatment that has no single one: its option, or a figure within its range. The API checks it again. */
function LinePrice({ line, onChange }) {
  const { price_type: type, price_options: options = [], price, max_price: max, price_note: note } = line.pricing
  if (type === 'options') {
    return (
      <Select aria-label={`${line.name} option`} className="mt-1.5" value={line.option} options={options.map((o) => ({ value: o.name, label: `${o.name} · ${formatCurrencyPrecise(o.price)}` }))}
        onChange={(e) => onChange({ option: e.target.value, unit_price: options.find((o) => o.name === e.target.value)?.price ?? '' })} />
    )
  }
  return (
    <Input aria-label={`${line.name} price`} className="mt-1.5" type="number" min={type === 'range' ? price : 0} max={type === 'range' ? max : undefined} step="0.01"
      placeholder={type === 'range' ? `${formatCurrencyPrecise(price)} – ${formatCurrencyPrecise(max)}` : 'Agreed price'}
      helperText={type === 'range' ? `From ${formatCurrencyPrecise(price)} to ${formatCurrencyPrecise(max)}` : note || 'Price on request'}
      value={line.unit_price} onChange={(e) => onChange({ unit_price: e.target.value })} />
  )
}

/** The clinic's counter: choose, take payment, print. The API works out every total again. */
export function ClinicBillingPage() {
  const toast = useToast()
  const { clinic } = useClinicAccess()
  const [tab, setTab] = useState('treatments')
  const [term, setTerm] = useState('')
  const [lines, setLines] = useState([])
  const [patient, setPatient] = useState(null)
  const [discount, setDiscount] = useState('')
  const [paid, setPaid] = useState('')
  const [method, setMethod] = useState('cash')
  const [reference, setReference] = useState('')
  const [prescription, setPrescription] = useState(false)
  const [custom, setCustom] = useState({ kind: 'consultation', description: 'Consultation', unit_price: '' })
  const [errors, setErrors] = useState({})
  const [done, setDone] = useState(null)
  const [pickerKey, setPickerKey] = useState(0)
  // One key per bill: pressing Charge twice, or a retry, can never make two.
  const [key, setKey] = useState(newKey)
  const create = useClinicMutation(clinicApi.createInvoice)

  const resource = tab === 'pharmacy' ? 'products' : tab === 'other' ? 'treatments' : tab
  const { data: catalogue = [] } = useClinicLookup(resource, {}, tab !== 'other')
  const needle = term.trim().toLowerCase()
  // A medicine is found by its name, generic name, brand, code or barcode.
  const shown = catalogue.filter((c) => (tab === 'products' ? c.type === 'product' : tab === 'pharmacy' ? c.type === 'pharmacy' : true)
    && [c.name, c.generic_name, c.brand, c.sku, c.barcode].some((f) => String(f ?? '').toLowerCase().includes(needle)))
  // The medicine whose pack (tablet, strip, box) is being chosen.
  const [choosing, setChoosing] = useState(null)
  const sellable = (item) => Number(item.sellable_quantity ?? item.stock_quantity ?? 0)
  const packs = (item) => (item.units ?? []).filter((u) => u.price != null)

  // A medicine by one of its packs: its own line at the pack's price; stock is counted in base units.
  const addPack = (item, unit) => {
    setLines((list) => {
      const at = list.findIndex((l) => l.uuid === item.uuid && l.kind === 'product' && (l.unit_uuid ?? null) === (unit?.uuid ?? null))
      if (at >= 0) return list.map((l, i) => (i === at ? { ...l, quantity: l.quantity + 1 } : l))
      const size = unit?.base_quantity ?? 1
      return [...list, {
        kind: 'product', uuid: item.uuid, unit_uuid: unit?.uuid, name: unit ? `${item.name} — ${unit.name} of ${size}` : item.name,
        unit_price: unit ? unit.price : item.price, quantity: 1, max: Math.floor(sellable(item) / size), rx: item.requires_prescription,
      }]
    })
    setErrors({})
  }
  const add = (item) => {
    const kind = KIND[tab]
    if (kind === 'product' && packs(item).length > 0) {
      setChoosing(item)
      return
    }
    // A treatment priced as a range, by option or on request is its own line: the cashier sets its price there.
    if (kind === 'treatment' && item.price_type && item.price_type !== 'fixed') {
      const first = item.price_options?.[0]
      setLines((list) => [...list, {
        kind, uuid: item.uuid, name: item.name, quantity: 1, id: newKey(), pricing: item,
        option: item.price_type === 'options' ? first?.name ?? '' : undefined,
        unit_price: item.price_type === 'options' ? first?.price ?? '' : item.price_type === 'range' ? item.price : '',
      }])
      setErrors({})
      return
    }
    setLines((list) => {
      const at = list.findIndex((l) => l.uuid === item.uuid && l.kind === kind)
      if (at >= 0) return list.map((l, i) => (i === at ? { ...l, quantity: l.quantity + 1 } : l))
      return [...list, { kind, uuid: item.uuid, name: item.name, unit_price: item.price, quantity: 1, max: kind === 'product' ? sellable(item) : undefined, rx: item.requires_prescription }]
    })
    setErrors({})
  }
  const addCustom = () => {
    setLines((list) => [...list, { ...custom, name: custom.description, quantity: 1, id: newKey() }])
    setCustom({ kind: 'other', description: '', unit_price: '' })
  }
  const quantity = (index, change) => setLines((list) => list.flatMap((l, i) => (i !== index ? [l] : l.quantity + change < 1 ? [] : [{ ...l, quantity: l.quantity + change }])))

  const subtotal = lines.reduce((sum, l) => sum + paisa(l.unit_price) * l.quantity, 0)
  const total = Math.max(0, subtotal - paisa(discount))
  const paying = paid === '' ? total : paisa(paid)
  const needsRx = lines.some((l) => l.rx)

  const reset = () => {
    setLines([])
    setPatient(null)
    setPickerKey((k) => k + 1)
    setDiscount('')
    setPaid('')
    setReference('')
    setPrescription(false)
    setErrors({})
    setDone(null)
    setKey(newKey())
  }

  const charge = () =>
    create.mutate(
      {
        idempotency_key: key,
        patient_uuid: patient?.uuid ?? null,
        items: lines.map(({ kind, uuid, unit_uuid, description, unit_price, quantity: q, option }) => ({ kind, uuid, unit_uuid: unit_uuid ?? null, description, unit_price, quantity: q, option })),
        discount: discount || 0,
        paid_amount: paying / 100,
        method,
        reference: reference || null,
        prescription_confirmed: prescription,
      },
      {
        onSuccess: (invoice) => setDone(invoice),
        onError: (e) => {
          const fieldErrors = Object.fromEntries(Object.entries(e.response?.data?.errors ?? {}).map(([k, m]) => [k, m[0]]))
          setErrors(fieldErrors)
          toast.error('The bill was not saved', Object.values(fieldErrors)[0] ?? e.response?.data?.message ?? 'Check your connection and press Charge again — it will not be charged twice.')
        },
      },
    )

  if (done) {
    return (
      <div className="mx-auto max-w-md space-y-4 pt-6">
        <div className="rounded-2xl border border-green-200 bg-green-50 p-6 text-center">
          <p className="font-display text-2xl font-semibold text-green-800">Invoice {done.number}</p>
          <p className="mt-2 text-green-800">
            {formatCurrencyPrecise(done.paid_amount)} received{Number(done.remaining) > 0 && ` · ${formatCurrencyPrecise(done.remaining)} still due`}
          </p>
        </div>
        <Button size="lg" className="w-full" leadingIcon={Printer} onClick={() => printInvoice(done, clinic)}>Print invoice</Button>
        <Button size="lg" variant="outline" className="w-full" onClick={reset}>New bill</Button>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <ClinicPageHeader title="POS / Billing" hint="Choose what was provided, take the payment, print the invoice." />
      {/* min-w-0: the grid items may shrink to the screen; otherwise the row of tabs widens the page on a phone and cuts off the tiles. */}
      <div className="grid gap-4 xl:grid-cols-[1fr_25rem]">
        <section className="min-w-0 rounded-2xl border border-clinic-line bg-white p-4">
          <div className="overflow-x-auto"><Tabs tabs={TABS} active={tab} onChange={setTab} /></div>
          {tab === 'other' ? (
            <div className="mt-4 grid max-w-lg gap-3 sm:grid-cols-2">
              <Select label="Type" value={custom.kind} onChange={(e) => setCustom({ ...custom, kind: e.target.value, description: e.target.value === 'consultation' ? 'Consultation' : '' })} options={[{ value: 'consultation', label: 'Consultation' }, { value: 'other', label: 'Other' }]} />
              <Input label="Price (PKR)" type="number" min="0" step="0.01" value={custom.unit_price} onChange={(e) => setCustom({ ...custom, unit_price: e.target.value })} />
              <div className="sm:col-span-2"><Input label="Description" value={custom.description} onChange={(e) => setCustom({ ...custom, description: e.target.value })} /></div>
              <Button leadingIcon={Plus} className="sm:col-span-2" disabled={!custom.description.trim() || custom.unit_price === ''} onClick={addCustom}>Add to bill</Button>
            </div>
          ) : (
            <>
              <div className="mt-4 max-w-sm"><Input leadingIcon={Search} placeholder="Search…" aria-label="Search the price list" value={term} onChange={(e) => setTerm(e.target.value)} /></div>
              <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
                {shown.map((item) => {
                  const unavailable = KIND[tab] === 'product' && (sellable(item) < 1 || item.is_expired)
                  return (
                    <button key={item.uuid} type="button" disabled={unavailable} onClick={() => add(item)} className="flex min-h-24 flex-col justify-between rounded-xl border border-clinic-line bg-clinic-canvas p-3.5 text-left transition hover:border-primary/50 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50">
                      <span className="text-sm font-semibold text-gray-900">{item.name}</span>
                      <span className="mt-2 flex items-end justify-between gap-2">
                        <span className="text-xs text-gray-500">
                          {KIND[tab] === 'product' ? (item.is_expired ? 'Expired' : sellable(item) < 1 ? 'Out of stock' : `${sellable(item)} ${item.base_unit ?? ''} in stock`) : item.sessions_count ? `${item.sessions_count} sessions` : `${item.duration_minutes} min`}
                          {KIND[tab] === 'product' && packs(item).length > 0 && ` · ${packs(item).map((u) => u.name).join(', ')}`}
                          {item.requires_prescription && ' · Rx'}
                        </span>
                        <span className="text-right text-sm font-bold text-primary">{KIND[tab] === 'treatment' ? priceLabel(item) : KIND[tab] === 'product' ? `${formatCurrencyPrecise(item.price)}${item.base_unit ? ` / ${item.base_unit}` : ''}` : formatCurrencyPrecise(item.price)}</span>
                      </span>
                    </button>
                  )
                })}
              </div>
              {shown.length === 0 && <EmptyState title="Nothing here" description={term ? 'Try another search.' : 'Add it first from its own page in the menu.'} />}
              {choosing && (
                <Modal isOpen onClose={() => setChoosing(null)} title={`${choosing.name}${choosing.strength ? ` ${choosing.strength}` : ''}`} size="sm">
                  <p className="text-sm text-gray-600">{sellable(choosing)} {choosing.base_unit ?? 'unit'}s in stock that can be sold.</p>
                  <div className="mt-3 space-y-2">
                    {[{ uuid: null, name: choosing.base_unit ?? 'unit', base_quantity: 1, price: choosing.price }, ...packs(choosing)].map((u) => {
                      const enough = Math.floor(sellable(choosing) / u.base_quantity) > 0
                      const label = u.uuid ? `${u.name} of ${u.base_quantity}` : `1 ${u.name}`
                      return (
                        <button key={u.uuid ?? 'base'} type="button" disabled={!enough} onClick={() => addPack(choosing, u.uuid ? u : null)} className="flex w-full items-center justify-between rounded-lg border border-gray-200 px-4 py-3 text-left text-sm hover:border-primary/50 hover:bg-primary-tint/40 disabled:cursor-not-allowed disabled:opacity-50">
                          <span className="font-medium text-gray-900">{label}</span>
                          <span className="font-semibold text-primary">{formatCurrencyPrecise(u.price)}</span>
                        </button>
                      )
                    })}
                  </div>
                  <Button className="mt-4 w-full" onClick={() => setChoosing(null)}>Done</Button>
                </Modal>
              )}
            </>
          )}
        </section>

        <aside className="flex min-w-0 flex-col gap-4 rounded-2xl border border-clinic-line bg-white p-4 xl:sticky xl:top-0 xl:self-start">
          <PatientPicker key={pickerKey} label="Patient (needed for packages)" value={patient?.uuid} onChange={(_, p) => setPatient(p)} error={errors.patient_uuid} />
          {lines.length === 0 ? (
            <EmptyState icon={ShoppingCart} title="The bill is empty" description="Tap an item to add it." className="py-8" />
          ) : (
            <ul className="divide-y divide-gray-100">
              {lines.map((l, i) => (
                <li key={l.id ?? l.kind + l.uuid} className="py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 text-sm font-medium text-gray-900">{l.name}</span>
                    <span className="flex items-center rounded-lg border border-gray-200">
                      <button type="button" aria-label={`One less ${l.name}`} className="p-1.5 hover:text-primary" onClick={() => quantity(i, -1)}>{l.quantity === 1 ? <Trash2 size={14} /> : <Minus size={14} />}</button>
                      <span className="w-7 text-center text-sm tabular-nums">{l.quantity}</span>
                      <button type="button" aria-label={`One more ${l.name}`} disabled={l.max !== undefined && l.quantity >= l.max} className="p-1.5 hover:text-primary disabled:opacity-30" onClick={() => quantity(i, 1)}><Plus size={14} /></button>
                    </span>
                    <span className="w-24 text-right text-sm tabular-nums">{formatCurrencyPrecise((paisa(l.unit_price) * l.quantity) / 100)}</span>
                  </div>
                  {l.pricing && <LinePrice line={l} onChange={(patch) => setLines((list) => list.map((x, j) => (j === i ? { ...x, ...patch } : x)))} />}
                  {errors[`items.${i}`] && <p className="mt-1 text-xs text-red-600">{errors[`items.${i}`]}</p>}
                </li>
              ))}
            </ul>
          )}
          {needsRx && (
            <div className="rounded-lg bg-amber-50 p-3">
              <Checkbox label="I have seen the prescription" checked={prescription} onChange={(e) => setPrescription(e.target.checked)} />
              {errors.prescription_confirmed && <p className="mt-1 text-xs text-red-600">{errors.prescription_confirmed}</p>}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Input label="Discount (PKR)" type="number" min="0" step="0.01" value={discount} error={errors.discount} onChange={(e) => setDiscount(e.target.value)} />
            <Input label="Paying now" type="number" min="0" step="0.01" placeholder={(total / 100).toFixed(2)} value={paid} error={errors.paid_amount ?? errors.amount} onChange={(e) => setPaid(e.target.value)} />
            <Select label="Method" value={method} onChange={(e) => setMethod(e.target.value)} options={PAYMENT_METHODS} />
            <Input label="Reference" value={reference} onChange={(e) => setReference(e.target.value)} />
          </div>
          <dl className="space-y-1 border-t border-gray-100 pt-3 text-sm">
            <div className="flex justify-between text-gray-600"><dt>Subtotal</dt><dd className="tabular-nums">{formatCurrencyPrecise(subtotal / 100)}</dd></div>
            <div className="flex items-end justify-between"><dt className="font-semibold">Total</dt><dd className="text-2xl font-semibold text-gray-900 tabular-nums">{formatCurrencyPrecise(total / 100)}</dd></div>
            {paying < total && <div className="flex justify-between text-amber-700"><dt>Still due</dt><dd className="tabular-nums">{formatCurrencyPrecise((total - paying) / 100)}</dd></div>}
          </dl>
          <Button size="lg" className="w-full" disabled={lines.length === 0 || lines.some((l) => l.pricing && l.unit_price === '')} isLoading={create.isPending} onClick={charge}>
            {paying > 0 ? `Charge ${formatCurrencyPrecise(paying / 100)}` : 'Save unpaid'}
          </Button>
        </aside>
      </div>
    </div>
  )
}
