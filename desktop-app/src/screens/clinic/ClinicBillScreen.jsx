import { useMemo, useState } from 'react'
import { CalendarClock, Clock, Gift, Package, Pill, Plus, RefreshCw, Sparkles, Stethoscope } from 'lucide-react'
import { clinicApi } from '../../api/clinicApi'
import { apiErrorMessage } from '../../api/client'
import { useSession } from '../../providers/SessionContext'
import { useClinic } from '../../providers/ClinicContext'
import { TopBar } from '../../components/layout/TopBar'
import { Button } from '../../components/ui/Button'
import { SelectField, TextField } from '../../components/ui/Field'
import { ErrorBanner, Spinner } from '../../components/ui/Feedback'
import { PatientPicker } from '../../components/clinic/PatientPicker'
import { PrescribedMedicines } from '../../components/clinic/PrescribedMedicines'
import { PackPicker } from '../../components/clinic/PackPicker'
import { ClinicReceiptView } from '../../components/receipt/ClinicReceiptView'
import { BillFooter, BillItems, BillLineRow, BillPanel, ClearBillButton, PartPayment, QuantityStepper, SectionLabel } from '../../components/sale/BillParts'
import { BillTabStrip } from '../../components/sale/BillTabs'
import { clinicTabLabel, isEmptyBill } from '../../lib/clinicTabs'
import { MenuGrid } from '../../components/sale/MenuGrid'
import { MenuTabs } from '../../components/sale/MenuTabs'
import { ProductTiles } from '../../components/sale/ProductGrid'
import { PaymentControl } from '../../components/sale/PaymentControls'
import { formatMoney } from '../../lib/format'
import { METHOD_LABELS, addCustom, addItem, addPrescribed, baseOnBill, billProblem, changeQuantity, countsOnBill, invoicePayload, linePriceProblem, paisa, priceLabel, removeOne, sellable, totals, withoutPrescribed } from '../../lib/clinicBill'

const money = (value) => formatMoney(value)

/** The tabs of the clinic's menu, as the Studio's Services · Products. */
const TABS = [
  { value: 'treatments', label: 'Treatments', icon: Sparkles },
  { value: 'packages', label: 'Packages', icon: Gift },
  { value: 'products', label: 'Products', icon: Package },
  { value: 'pharmacy', label: 'Pharmacy', icon: Pill },
  { value: 'other', label: 'Consultation / other', icon: Stethoscope },
]

/** A treatment's tile: its time and its price ("Rs 6,000 – 9,000", "From Rs 13,000"). */
const describeTreatment = (item) => ({
  meta: item.duration_minutes ? (
    <>
      <Clock size={12} /> {item.duration_minutes} min
    </>
  ) : null,
  price: priceLabel(item, money),
  wasPrice: null,
})

/** A package's tile: how many sessions, and its price. */
const describePackage = (item) => ({
  meta: item.sessions_count ? (
    <>
      <CalendarClock size={12} /> {item.sessions_count} sessions
    </>
  ) : null,
  price: money(item.price),
  wasPrice: null,
})

/** The lowest price in a category of treatments (a priced option, or the bottom of a range), for its tile's "from". */
const lowestTreatmentPrice = (items) =>
  items.reduce((lowest, item) => {
    const prices = item.price_type === 'options' ? (item.price_options ?? []).map((o) => Number(o.price)) : item.price_type === 'on_request' ? [] : [Number(item.price)]
    return Math.min(lowest, ...prices.filter((p) => p > 0))
  }, Infinity)

/**
 * The skin clinic's counter, laid out as the Studio's sale screen: the menu on
 * the left (tabs, search, category tiles, then the items), the bill on the
 * right (the patient, the items, a discount, the payment, then the totals and
 * Charge). Choose what was provided, choose the patient, take the payment,
 * print. The server prices every line again; one key per bill means pressing
 * Charge twice, or again after a dropped connection, never makes two bills.
 */
export function ClinicBillScreen({ prefs }) {
  const { clinic } = useSession()
  const { treatments, categories, packages, products, isLoading, error, reload, bill, billId, updateBill, resetBill, tabs: billTabs } = useClinic()
  const [tab, setTab] = useState('treatments')
  const [custom, setCustom] = useState({ kind: 'consultation', description: 'Consultation', unit_price: '' })
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState({})
  const [done, setDone] = useState(null)
  // The medicine whose pack (tablet, strip, box) is being chosen.
  const [picking, setPicking] = useState(null)

  const counts = useMemo(() => countsOnBill(bill.lines), [bill.lines])
  const onBillOf = (kind) => new Map([...counts].filter(([key]) => key.startsWith(`${kind}:`)).map(([key, n]) => [key.slice(kind.length + 1), n]))
  const typeOf = useMemo(() => new Map(products.map((p) => [p.uuid, p.type])), [products])
  const linesOf = (test) => bill.lines.filter(test).length
  const tabs = TABS.map((t) => ({
    ...t,
    count:
      t.value === 'treatments'
        ? linesOf((l) => l.kind === 'treatment')
        : t.value === 'packages'
          ? linesOf((l) => l.kind === 'package')
          : t.value === 'products'
            ? linesOf((l) => l.kind === 'product' && typeOf.get(l.uuid) !== 'pharmacy')
            : t.value === 'pharmacy'
              ? linesOf((l) => l.kind === 'product' && typeOf.get(l.uuid) === 'pharmacy')
              : linesOf((l) => l.kind === 'consultation' || l.kind === 'other'),
  }))

  const t = totals(bill)
  const problem = billProblem(bill)
  const methods = (clinic?.payment_methods ?? ['cash', 'card', 'bank_transfer', 'online']).map((value) => ({ value, label: METHOD_LABELS[value] ?? value }))
  const isEmpty = bill.lines.length === 0

  const setLines = (next) => {
    updateBill((prev) => ({ lines: typeof next === 'function' ? next(prev.lines) : next }))
    setErrors({})
  }
  const setQuantity = (id, value) =>
    setLines((lines) => lines.map((l) => (l.id === id ? { ...l, quantity: Math.max(1, Math.min(l.max ?? Infinity, Math.floor(Number(value)) || 1)) } : l)))
  const add = (kind) => (item) => setLines((lines) => addItem(lines, item, kind))
  const based = useMemo(() => baseOnBill(bill.lines), [bill.lines])
  // A medicine sold in packs asks which; one sold only by its base unit goes straight on the bill.
  const addProduct = (item) => ((item.units ?? []).some((u) => u.price != null) ? setPicking(item) : setLines((lines) => addItem(lines, item, 'product')))
  const addPack = (item, unit) => setLines((lines) => addItem(lines, item, 'product', unit))
  const takePack = (item, unit) =>
    setLines((lines) => {
      const at = lines.findLastIndex((l) => l.kind === 'product' && l.uuid === item.uuid && (l.unit_uuid ?? null) === (unit?.uuid ?? null) && !l.rxItem)
      return at < 0 ? lines : changeQuantity(lines, lines[at].id, -1)
    })
  const takeOne = (kind) => (item) => setLines((lines) => removeOne(lines, item.uuid, kind))

  const charge = async () => {
    // The tab being charged: it is the one emptied, whichever is on screen when the bill is saved.
    const chargedId = billId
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
      setDone({ invoice, notice, tendered: t.change > 0 ? t.tendered / 100 : null })
      // At once, with a new key: the next bill must never reuse this one's.
      resetBill(chargedId)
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
        <TopBar title="Sale complete" subtitle="Print the receipt, then start the next bill." />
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

  const nothingLoaded = treatments.length + packages.length + products.length === 0

  return (
    <div className="flex h-full flex-1">
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          title="Treatments"
          subtitle="Tap treatments, packages and products to add them to the bill, then choose the patient."
          actions={
            <Button variant="ghost" size="sm" icon={RefreshCw} onClick={reload} title="Load the clinic price list again">
              Refresh
            </Button>
          }
        />
        <div className="flex min-h-0 flex-1 flex-col px-8 pt-6 max-[1199px]:px-5">
          {error ? (
            <ErrorBanner onRetry={reload}>Couldn&apos;t load the clinic price list. {error}</ErrorBanner>
          ) : isLoading && nothingLoaded ? (
            <Spinner label="Loading the clinic price list…" />
          ) : (
            <>
              <MenuTabs tabs={tabs} active={tab} onChange={setTab} />
              {tab === 'treatments' ? (
                <MenuGrid
                  services={treatments}
                  categories={categories}
                  onBill={onBillOf('treatment')}
                  onAdd={add('treatment')}
                  onRemoveOne={takeOne('treatment')}
                  describe={describeTreatment}
                  fromPrice={lowestTreatmentPrice}
                  noun="treatment"
                  searchPlaceholder="Search the whole price list — e.g. laser, facial, peel…"
                  emptyText="There are no treatments on the clinic's price list yet."
                />
              ) : tab === 'packages' ? (
                <MenuGrid
                  key="packages"
                  flat
                  services={packages}
                  onBill={onBillOf('package')}
                  onAdd={add('package')}
                  onRemoveOne={takeOne('package')}
                  describe={describePackage}
                  noun="package"
                  searchPlaceholder="Search packages…"
                  emptyText="There are no packages yet. They are added in the admin panel (Skin Clinic → Packages)."
                />
              ) : tab === 'other' ? (
                <div className="grid max-w-xl gap-3 rounded-2xl border border-neutral-200 bg-white p-5 shadow-soft sm:grid-cols-2">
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
                <ProductTiles
                  key={tab}
                  products={products.filter((p) => (tab === 'pharmacy' ? p.type === 'pharmacy' : p.type !== 'pharmacy'))}
                  currency="PKR"
                  quantityOf={(p) => based.get(p.uuid) ?? 0}
                  onAdd={addProduct}
                  onRemoveOne={takeOne('product')}
                  stockOf={sellable}
                  searchText={(p) => [p.generic_name, p.brand, p.barcode, p.strength].filter(Boolean).join(' ')}
                  subtitle={(p) => [p.generic_name && p.generic_name !== p.name ? p.generic_name : null, p.strength, (p.units ?? []).filter((u) => u.price != null).map((u) => u.name).join(' · ')].filter(Boolean).join(' · ') || null}
                  priceLabel={(p) => `${money(p.price)} / ${p.base_unit ?? 'unit'}`}
                  unavailable={(p) => (p.is_expired ? 'Expired' : null)}
                  tag={(p) => [p.requires_prescription && 'Prescription', p.expires_soon && 'Expires soon'].filter(Boolean).join(' · ') || null}
                  searchPlaceholder={tab === 'pharmacy' ? 'Search medicines — name, generic, brand, code or barcode…' : 'Search products — name, brand, code or barcode…'}
                  emptyTitle={tab === 'pharmacy' ? 'No medicines yet' : 'No products yet'}
                  emptyDescription="They are added in the admin panel (Skin Clinic → Products / Pharmacy)."
                />
              )}
            </>
          )}
        </div>
      </div>

      {picking && <PackPicker product={picking} lines={bill.lines} onAdd={addPack} onRemoveOne={takePack} onClose={() => setPicking(null)} />}

      {/* The bill: the same panel as the Studio's. The lines scroll; the totals and Charge stay in view. */}
      <BillPanel inert={saving}>
        {/* One tab per patient being seen, as the Studio's bill tabs. */}
        <BillTabStrip
          tabs={billTabs.tabs.map((tab) => ({ id: tab.id, label: clinicTabLabel(tab), items: tab.bill.lines.length, empty: isEmptyBill(tab.bill) }))}
          activeId={billTabs.activeId}
          limit={billTabs.limit}
          canAdd={billTabs.canAdd}
          overLimit={billTabs.overLimit}
          onAdd={() => {
            billTabs.add()
            setErrors({})
          }}
          onSelect={(id) => {
            billTabs.select(id)
            setErrors({})
          }}
          onClose={billTabs.close}
          disabled={saving}
        />
        {!isEmpty && <ClearBillButton onClick={() => resetBill(billId)} disabled={saving} />}

        <div className="scrollbar-thin flex-1 space-y-5 overflow-y-auto px-6 py-5">
          <div>
            <SectionLabel>Patient</SectionLabel>
            <PatientPicker
              patient={bill.patient}
              onChange={(patient) => {
                updateBill((prev) => ({ patient, lines: patient?.uuid === prev.patient?.uuid ? prev.lines : withoutPrescribed(prev.lines) }))
                setErrors({})
              }}
            />
            {errors.patient_uuid && <p className="mt-1 text-xs text-error">{errors.patient_uuid}</p>}
            {/* What the doctor prescribed this patient and the counter hasn't given yet. */}
            {bill.patient && <PrescribedMedicines patient={bill.patient} lines={bill.lines} onAdd={(due) => setLines((lines) => due.reduce(addPrescribed, lines))} />}
            {bill.appointment && (
              <p className="mt-2 rounded-lg bg-primary-tint px-3 py-2 text-xs text-primary-text">
                From the appointment at {new Date(bill.appointment.scheduled_at).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true })}. It is marked done when this bill is saved.
              </p>
            )}
          </div>

          <BillItems empty={isEmpty} emptyText="Tap treatments, packages or products to add them.">
            {bill.lines.map((line, index) => (
              <BillLineRow
                key={line.id}
                label={line.name}
                detail={line.pricing ? line.category : line.rxItem ? `${money(line.unit_price)} each · prescribed${line.dosage ? `: ${line.dosage}` : ''}` : `${money(line.unit_price)} each`}
                stepper={
                  <QuantityStepper
                    label={line.name}
                    quantity={line.quantity}
                    max={line.max}
                    onChange={(value) => setQuantity(line.id, value)}
                    onRemove={() => setLines((lines) => lines.filter((l) => l.id !== line.id))}
                  />
                }
                amount={money((paisa(line.unit_price) * line.quantity) / 100)}
                onRemove={() => setLines((lines) => lines.filter((l) => l.id !== line.id))}
              >
                {line.pricing && <LinePrice line={line} onChange={(patch) => setLines((lines) => lines.map((l) => (l.id === line.id ? { ...l, ...patch } : l)))} />}
                {errors[`items.${index}`] && <p className="mt-1 text-[11px] text-error">{errors[`items.${index}`]}</p>}
              </BillLineRow>
            ))}
          </BillItems>

          {t.needsRx && (
            <label className="flex items-start gap-2.5 rounded-xl bg-warning-tint px-3.5 py-3 text-sm text-warning">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[var(--color-primary)]" checked={bill.prescription} onChange={(e) => updateBill({ prescription: e.target.checked })} />
              I have seen the prescription.
            </label>
          )}

          {!isEmpty && (
            <>
              <TextField label="Discount (PKR)" type="number" min="0" inputMode="decimal" placeholder="Optional" value={bill.discount} error={errors.discount} onChange={(e) => updateBill({ discount: e.target.value })} />
              <PaymentControl
                methods={methods}
                payment={{ method: bill.method, tendered: bill.tendered, reference: bill.reference }}
                onChange={(payment) => updateBill({ method: payment.method, tendered: payment.tendered, reference: payment.reference })}
                total={t.paying / 100}
                currency="PKR"
              />
              <PartPayment amount={bill.paid} total={t.total / 100} onChange={(paid) => updateBill({ paid })} />
            </>
          )}
        </div>

        <BillFooter
          subtotal={t.subtotal / 100}
          discount={Math.min(t.subtotal, paisa(bill.discount)) / 100}
          total={t.total / 100}
          paidNow={t.paying / 100}
          currency="PKR"
          error={errors._ ?? (problem && !isEmpty ? problem : null)}
          onCharge={charge}
          isCharging={saving}
          disabled={Boolean(problem)}
        />
      </BillPanel>
    </div>
  )
}

/** The price of a treatment with no single one: its option, or a figure within its range — under the line, as the Studio's "Price each". */
function LinePrice({ line, onChange }) {
  const { price_type: type, price_options: options = [], price, max_price: max, price_note: note } = line.pricing
  const problem = line.unit_price !== '' ? linePriceProblem(line) : null
  if (type === 'options') {
    return (
      <label className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-neutral-500">
        Option
        <select
          aria-label={`${line.name} option`}
          value={line.option}
          onChange={(e) => onChange({ option: e.target.value, unit_price: options.find((o) => o.name === e.target.value)?.price ?? '' })}
          className="h-9 min-w-0 flex-1 rounded-lg border border-neutral-200 bg-white px-2 text-sm text-neutral-900 focus:border-primary focus:outline-none"
        >
          {options.map((o) => (
            <option key={o.name} value={o.name}>
              {o.name} · {money(o.price)}
            </option>
          ))}
        </select>
      </label>
    )
  }
  return (
    <div className="mt-1.5 flex items-center justify-between gap-2">
      <p className={`min-w-0 text-[11px] ${problem ? 'text-error' : 'text-neutral-500'}`}>{problem ?? (type === 'range' ? `From ${money(price)} to ${money(max)}` : note || 'Price on request: type the agreed price')}</p>
      <label className="flex shrink-0 items-center gap-2 text-[11px] text-neutral-500">
        Price each
        <input
          type="number"
          min={type === 'range' ? price : 0}
          max={type === 'range' ? max : undefined}
          step="any"
          inputMode="decimal"
          placeholder={type === 'range' ? '' : 'Agreed price'}
          value={line.unit_price}
          onChange={(e) => onChange({ unit_price: e.target.value })}
          className={`h-9 w-24 rounded-lg border px-2 text-right text-sm text-neutral-900 focus:border-primary focus:outline-none ${problem ? 'border-error' : 'border-neutral-200'}`}
          aria-label={`${line.name} price`}
        />
      </label>
    </div>
  )
}
