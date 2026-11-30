import { useMemo, useState } from 'react'
import { Minus, Plus, RefreshCw, Search, ShoppingCart, Trash2 } from 'lucide-react'
import { clinicApi } from '../../api/clinicApi'
import { apiErrorMessage } from '../../api/client'
import { useSession } from '../../providers/SessionContext'
import { useClinic } from '../../providers/ClinicContext'
import { TopBar } from '../../components/layout/TopBar'
import { Button } from '../../components/ui/Button'
import { SelectField, TextField } from '../../components/ui/Field'
import { EmptyState, ErrorBanner, Segmented, Spinner } from '../../components/ui/Feedback'
import { PatientPicker } from '../../components/clinic/PatientPicker'
import { ClinicReceiptView } from '../../components/receipt/ClinicReceiptView'
import { formatMoney } from '../../lib/format'
import {
  CLINIC_TABS,
  METHOD_LABELS,
  addCustom,
  addItem,
  billProblem,
  changeQuantity,
  groupByCategory,
  invoicePayload,
  linePriceProblem,
  paisa,
  priceLabel,
  totals,
} from '../../lib/clinicBill'

const money = (value) => formatMoney(value)

/**
 * The skin clinic's counter: pick treatments, packages and products (or type
 * a consultation), choose the patient, take the payment, print. The server
 * prices every line again; one key per bill means pressing Charge twice, or
 * again after a dropped connection, never makes two bills.
 */
export function ClinicBillScreen({ prefs }) {
  const { clinic } = useSession()
  const { treatments, categories, packages, products, isLoading, error, reload, bill, updateBill, resetBill } = useClinic()
  const [tab, setTab] = useState('treatments')
  const [term, setTerm] = useState('')
  const [custom, setCustom] = useState({ kind: 'consultation', description: 'Consultation', unit_price: '' })
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState({})
  const [done, setDone] = useState(null)

  const kind = CLINIC_TABS.find((t) => t.value === tab)?.kind
  const shown = useMemo(() => {
    const list = tab === 'treatments' ? treatments : tab === 'packages' ? packages : products.filter((p) => (tab === 'pharmacy' ? p.type === 'pharmacy' : p.type !== 'pharmacy'))
    const search = term.trim().toLowerCase()
    return search ? list.filter((item) => `${item.name} ${item.category ?? ''}`.toLowerCase().includes(search)) : list
  }, [tab, term, treatments, packages, products])
  const groups = useMemo(() => groupByCategory(shown, categories), [shown, categories])

  const t = totals(bill)
  const problem = billProblem(bill)
  const methods = (clinic?.payment_methods ?? ['cash', 'card', 'bank_transfer', 'online']).map((value) => ({ value, label: METHOD_LABELS[value] ?? value }))

  const setLines = (next) => {
    updateBill((prev) => ({ lines: typeof next === 'function' ? next(prev.lines) : next }))
    setErrors({})
  }

  const charge = async () => {
    setSaving(true)
    setErrors({})
    try {
      const invoice = await clinicApi.createInvoice(invoicePayload(bill))
      // A bill made from an appointment closes it.
      let notice = null
      if (bill.appointment) {
        await clinicApi
          .setAppointmentStatus(bill.appointment, 'completed')
          .catch(() => {
            notice = 'The bill is saved, but its appointment could not be marked done.'
          })
      }
      setDone({ invoice, notice, tendered: t.change > 0 ? (t.paying + t.change) / 100 : null })
      // At once, with a new key: the next bill must never reuse this one's.
      resetBill()
      // What was sold is off the shelf now.
      reload()
    } catch (failure) {
      const fields = Object.fromEntries(Object.entries(failure?.response?.data?.errors ?? {}).map(([k, m]) => [k, m[0]]))
      setErrors({ ...fields, _: Object.values(fields)[0] ?? apiErrorMessage(failure, 'The bill was not saved. Press Charge again: it will not be charged twice.') })
    } finally {
      setSaving(false)
    }
  }

  if (done) {
    return (
      <div className="flex h-full flex-1 flex-col">
        <TopBar title="Skin Clinic · Bill" subtitle={clinic?.name} />
        <ClinicReceiptView
          invoice={done.invoice}
          clinic={clinic}
          tendered={done.tendered}
          notice={done.notice}
          autoPrint={prefs.autoPrint}
          paperWidth={prefs.paperWidth}
          onDone={() => setDone(null)}
        />
      </div>
    )
  }

  return (
    <div className="flex h-full flex-1 flex-col">
      <TopBar
        title="Skin Clinic · Bill"
        subtitle="Choose what was provided, take the payment, print."
        actions={
          <Button variant="ghost" size="sm" icon={RefreshCw} onClick={reload} title="Load the clinic price list again">
            Refresh
          </Button>
        }
      />
      <div className="flex min-h-0 flex-1">
        <section className="scrollbar-thin flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto px-8 py-6 max-[1199px]:px-5">
          <Segmented options={CLINIC_TABS.map(({ value, label }) => ({ value, label }))} value={tab} onChange={setTab} size="lg" />
          {error && <ErrorBanner onRetry={reload}>{error}</ErrorBanner>}

          {tab === 'other' ? (
            <div className="grid max-w-xl gap-3 rounded-2xl bg-white p-5 shadow-soft sm:grid-cols-2">
              <SelectField
                label="Type"
                value={custom.kind}
                onChange={(e) => setCustom({ ...custom, kind: e.target.value, description: e.target.value === 'consultation' ? 'Consultation' : '' })}
                options={[
                  { value: 'consultation', label: 'Consultation' },
                  { value: 'other', label: 'Other' },
                ]}
              />
              <TextField label="Price (PKR)" type="number" min="0" value={custom.unit_price} onChange={(e) => setCustom({ ...custom, unit_price: e.target.value })} />
              <TextField className="sm:col-span-2" label="Description" value={custom.description} onChange={(e) => setCustom({ ...custom, description: e.target.value })} />
              <Button
                className="sm:col-span-2"
                icon={Plus}
                disabled={!custom.description.trim() || custom.unit_price === ''}
                onClick={() => {
                  setLines((lines) => addCustom(lines, custom))
                  setCustom({ kind: 'other', description: '', unit_price: '' })
                }}
              >
                Add to bill
              </Button>
            </div>
          ) : (
            <>
              <TextField className="max-w-sm" icon={Search} placeholder="Search…" value={term} onChange={(e) => setTerm(e.target.value)} aria-label="Search the clinic price list" />
              {isLoading && shown.length === 0 ? (
                <Spinner label="Loading the clinic price list…" />
              ) : shown.length === 0 ? (
                <EmptyState title="Nothing here" description={term ? 'Try another search.' : 'Add it in the admin panel (Skin Clinic) first.'} />
              ) : (
                groups.map((group) => (
                  <div key={group.name} className="space-y-3">
                    {group.name && <h2 className="font-display text-lg font-semibold text-neutral-800">{group.name}</h2>}
                    <div className="grid grid-cols-3 gap-3 max-[1199px]:grid-cols-2">
                      {group.items.map((item) => {
                        const isProduct = kind === 'product'
                        const unavailable = isProduct && (Number(item.stock_quantity) < 1 || item.is_expired)
                        return (
                          <button
                            key={item.uuid}
                            type="button"
                            disabled={unavailable}
                            onClick={() => setLines((lines) => addItem(lines, item, kind))}
                            className="flex min-h-[104px] flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-4 text-left shadow-soft transition hover:border-primary/50 hover:shadow-md active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <span className="font-semibold leading-snug text-neutral-900">{item.name}</span>
                            <span className="mt-2 flex items-end justify-between gap-2">
                              <span className="whitespace-nowrap text-xs text-neutral-500">
                                {isProduct
                                  ? item.is_expired
                                    ? 'Expired'
                                    : Number(item.stock_quantity) < 1
                                      ? 'Out of stock'
                                      : `${item.stock_quantity} in stock`
                                  : item.sessions_count
                                    ? `${item.sessions_count} sessions`
                                    : item.duration_minutes
                                      ? `${item.duration_minutes} min`
                                      : ''}
                                {item.requires_prescription && ' · Rx'}
                              </span>
                              <span className="text-right text-sm font-bold text-primary">{kind === 'treatment' ? priceLabel(item, money) : money(item.price)}</span>
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ))
              )}
            </>
          )}
        </section>

        {/* The lines scroll; the payment and Charge stay in view. */}
        <aside className="flex w-[410px] shrink-0 flex-col border-l border-neutral-200 bg-white max-[1199px]:w-[360px]" inert={saving}>
          <div className="scrollbar-thin flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 py-5">
            <PatientPicker patient={bill.patient} onChange={(patient) => updateBill({ patient })} />
            {errors.patient_uuid && <p className="-mt-2 text-xs text-error">{errors.patient_uuid}</p>}
            {bill.appointment && (
              <p className="rounded-lg bg-primary-tint px-3 py-2 text-xs text-primary-text">
                From the appointment at {new Date(bill.appointment.scheduled_at).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true })}. It is marked done when this bill is saved.
              </p>
            )}

            {bill.lines.length === 0 ? (
              <EmptyState icon={ShoppingCart} title="The bill is empty" description="Tap a treatment, package or product to add it." />
            ) : (
              <ul className="divide-y divide-neutral-100">
                {bill.lines.map((line, index) => (
                  <li key={line.id} className="py-3">
                    <div className="flex items-center gap-2">
                      <span className="min-w-0 flex-1 text-sm font-semibold text-neutral-900">
                        {line.name}
                        {line.category && <span className="block truncate text-xs font-normal text-neutral-500">{line.category}</span>}
                      </span>
                      <span className="flex items-center rounded-lg border border-neutral-200">
                        <button type="button" aria-label={`One less ${line.name}`} className="p-2 text-neutral-500 hover:text-primary" onClick={() => setLines((lines) => changeQuantity(lines, line.id, -1))}>
                          {line.quantity === 1 ? <Trash2 size={15} /> : <Minus size={15} />}
                        </button>
                        <span className="w-7 text-center text-sm font-semibold tabular-nums">{line.quantity}</span>
                        <button
                          type="button"
                          aria-label={`One more ${line.name}`}
                          disabled={line.max !== undefined && line.quantity >= line.max}
                          className="p-2 text-neutral-500 hover:text-primary disabled:opacity-30"
                          onClick={() => setLines((lines) => changeQuantity(lines, line.id, 1))}
                        >
                          <Plus size={15} />
                        </button>
                      </span>
                      <span className="w-24 text-right text-sm font-semibold tabular-nums">{money((paisa(line.unit_price) * line.quantity) / 100)}</span>
                    </div>
                    {line.pricing && <LinePrice line={line} onChange={(patch) => setLines((lines) => lines.map((l) => (l.id === line.id ? { ...l, ...patch } : l)))} />}
                    {errors[`items.${index}`] && <p className="mt-1 text-xs text-error">{errors[`items.${index}`]}</p>}
                  </li>
                ))}
              </ul>
            )}

            {t.needsRx && (
              <label className="flex items-start gap-2.5 rounded-xl bg-warning-tint px-3.5 py-3 text-sm text-warning">
                <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[var(--color-primary)]" checked={bill.prescription} onChange={(e) => updateBill({ prescription: e.target.checked })} />
                I have seen the prescription.
              </label>
            )}
          </div>

          <div className="space-y-3 border-t border-neutral-200 px-5 pb-4 pt-3">
            <div className="grid grid-cols-2 gap-3">
              <TextField label="Discount (PKR)" type="number" min="0" value={bill.discount} error={errors.discount} onChange={(e) => updateBill({ discount: e.target.value })} />
              <TextField label={bill.method === 'cash' ? 'Cash received' : 'Paying now'} type="number" min="0" placeholder={(t.total / 100).toFixed(0)} value={bill.paid} error={errors.paid_amount} onChange={(e) => updateBill({ paid: e.target.value })} />
            </div>
            {t.total > 0 && (
              <>
                <Segmented options={methods} value={bill.method} onChange={(method) => updateBill({ method })} />
                {bill.method !== 'cash' && <TextField label="Reference" placeholder="Card slip or transfer no." value={bill.reference} onChange={(e) => updateBill({ reference: e.target.value })} />}
              </>
            )}

            <dl className="space-y-0.5 text-sm">
              {paisa(bill.discount) > 0 && (
                <div className="flex justify-between text-neutral-600">
                  <dt>Less discount</dt>
                  <dd className="tabular-nums">
                    {money(t.subtotal / 100)} - {money(paisa(bill.discount) / 100)}
                  </dd>
                </div>
              )}
              <div className="flex items-end justify-between">
                <dt className="font-semibold">Total</dt>
                <dd className="font-display text-3xl font-semibold tabular-nums text-neutral-900">{money(t.total / 100)}</dd>
              </div>
              {t.change > 0 && (
                <div className="flex justify-between font-semibold text-success">
                  <dt>Change to give</dt>
                  <dd className="tabular-nums">{money(t.change / 100)}</dd>
                </div>
              )}
              {t.due > 0 && (
                <div className="flex justify-between font-semibold text-warning">
                  <dt>Still due</dt>
                  <dd className="tabular-nums">{money(t.due / 100)}</dd>
                </div>
              )}
            </dl>

            {(errors._ || (problem && bill.lines.length > 0)) && <p className="text-sm text-error">{errors._ ?? problem}</p>}
            <div className="flex gap-2">
              {bill.lines.length > 0 && (
                <Button variant="outline" size="lg" disabled={saving} onClick={resetBill} title="Clear this bill">
                  Clear
                </Button>
              )}
              <Button size="lg" className="flex-1" disabled={Boolean(problem)} isLoading={saving} onClick={charge}>
                {bill.lines.length === 0 ? 'Charge' : t.paying > 0 ? `Charge ${money(t.paying / 100)}` : 'Save unpaid'}
              </Button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}

/** The price of a treatment with no single one: its option, or a figure within its range. */
function LinePrice({ line, onChange }) {
  const { price_type: type, price_options: options = [], price, max_price: max, price_note: note } = line.pricing
  const problem = linePriceProblem(line)
  if (type === 'options') {
    return (
      <SelectField
        className="mt-2"
        aria-label={`${line.name} option`}
        value={line.option}
        options={options.map((o) => ({ value: o.name, label: `${o.name} · ${money(o.price)}` }))}
        onChange={(e) => onChange({ option: e.target.value, unit_price: options.find((o) => o.name === e.target.value)?.price ?? '' })}
      />
    )
  }
  return (
    <TextField
      className="mt-2"
      aria-label={`${line.name} price`}
      type="number"
      min={type === 'range' ? price : 0}
      max={type === 'range' ? max : undefined}
      placeholder={type === 'range' ? `${money(price)} – ${money(max)}` : 'Agreed price'}
      hint={type === 'range' ? `From ${money(price)} to ${money(max)}` : note || 'Price on request: type the agreed price'}
      error={line.unit_price !== '' ? problem : null}
      value={line.unit_price}
      onChange={(e) => onChange({ unit_price: e.target.value })}
    />
  )
}
