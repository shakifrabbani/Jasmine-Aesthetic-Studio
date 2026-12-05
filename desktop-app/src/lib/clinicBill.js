/**
 * The skin clinic's bill at the counter: what is on it and what is sent to
 * the API (POST /clinic/invoices). The server prices every line again from
 * its own price list; these figures are only the screen's estimate.
 *
 * Kept free of React so it can be tested on its own (tests/clinicBill.test.js).
 */

/** Rupees → whole paisa, so sums never drift (0.1 + 0.2). */
export const paisa = (value) => Math.round(Number(value || 0) * 100)

export const newKey = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `k-${Date.now()}-${Math.random().toString(36).slice(2)}`

export const CLINIC_TABS = [
  { value: 'treatments', label: 'Treatments', kind: 'treatment' },
  { value: 'packages', label: 'Packages', kind: 'package' },
  { value: 'products', label: 'Products', kind: 'product' },
  { value: 'pharmacy', label: 'Pharmacy', kind: 'product' },
  { value: 'other', label: 'Consultation / other', kind: null },
]

export const METHOD_LABELS = { cash: 'Cash', card: 'Card', bank_transfer: 'Bank transfer', online: 'Online' }

/**
 * `paid` is what is paid now when it is not the whole bill ('' = all of it),
 * as the Studio's part payment; `tendered` is the cash handed over, only to
 * work out the change.
 */
export function emptyBill() {
  return { key: newKey(), lines: [], patient: null, discount: '', paid: '', tendered: '', method: 'cash', reference: '', prescription: false, appointment: null }
}

/** The price list under its categories, in the clinic's order ("Full Face" means little without "Laser Hair Removal" above it). */
export function groupByCategory(items, categories = []) {
  const order = new Map(categories.map((c, index) => [c.name, index]))
  const groups = new Map()
  for (const item of items) {
    const name = item.category ?? ''
    if (!groups.has(name)) groups.set(name, [])
    groups.get(name).push(item)
  }
  return [...groups].map(([name, list]) => ({ name, items: list })).sort((a, b) => (order.get(a.name) ?? 999) - (order.get(b.name) ?? 999))
}

/** Is this treatment priced by one fixed figure? Otherwise the counter sets its price on the line. */
export const hasFixedPrice = (item) => !item.price_type || item.price_type === 'fixed'

/**
 * Adds a catalogue item. A fixed-price item already on the bill gets one more;
 * a treatment priced by range, option or on request is always its own line,
 * with its price to choose there.
 */
export function addItem(lines, item, kind, unit = null) {
  // A medicine by one of its packs (a strip, a box): its own line, priced as the pack.
  if (kind === 'product' && unit) {
    const at = lines.findIndex((l) => l.uuid === item.uuid && l.unit_uuid === unit.uuid && !l.rxItem)
    if (at >= 0) return lines.map((l, i) => (i === at ? { ...l, quantity: l.quantity + 1 } : l))
    return [
      ...lines,
      {
        id: newKey(), kind, uuid: item.uuid, name: `${item.name} — ${unit.name} of ${unit.base_quantity}`, unit_price: unit.price, quantity: 1,
        unit_uuid: unit.uuid, unit_name: unit.name, unit_base: unit.base_quantity, max: Math.floor(sellable(item) / unit.base_quantity), rx: Boolean(item.requires_prescription),
      },
    ]
  }
  if (kind === 'treatment' && !hasFixedPrice(item)) {
    const first = item.price_options?.[0]
    return [
      ...lines,
      {
        id: newKey(),
        kind,
        uuid: item.uuid,
        name: item.name,
        category: item.category,
        quantity: 1,
        pricing: item,
        option: item.price_type === 'options' ? (first?.name ?? '') : undefined,
        unit_price: item.price_type === 'options' ? (first?.price ?? '') : item.price_type === 'range' ? Number(item.price) : '',
      },
    ]
  }
  // A medicine given against a prescription keeps its own line: a tap on its tile is one more over the counter.
  const at = lines.findIndex((l) => l.uuid === item.uuid && l.kind === kind && !l.pricing && !l.rxItem && !l.unit_uuid)
  if (at >= 0) return lines.map((l, i) => (i === at && (l.max === undefined || l.quantity < l.max) ? { ...l, quantity: l.quantity + 1 } : l))
  return [
    ...lines,
    {
      id: newKey(),
      kind,
      uuid: item.uuid,
      name: item.name,
      category: kind === 'treatment' ? item.category : undefined,
      unit_price: item.price,
      quantity: 1,
      max: kind === 'product' ? sellable(item) : undefined,
      rx: Boolean(item.requires_prescription),
    },
  ]
}

/** What of an item may be sold, in base units: its stock not past expiry. */
export const sellable = (item) => Number(item.sellable_quantity ?? item.stock_quantity ?? 0)

/** Base units of each item on the bill (uuid → tablets), across its lines and packs. */
export function baseOnBill(lines) {
  const counts = new Map()
  for (const l of lines) if (l.kind === 'product' && l.uuid) counts.set(l.uuid, (counts.get(l.uuid) ?? 0) + l.quantity * (l.unit_base ?? 1))
  return counts
}

/**
 * A medicine the doctor prescribed this patient (GET patients/{uuid}/medicines-due),
 * given against that prescription: its own line, as many as are still due and
 * in stock. The doctor's prescription is the one seen, so it needs no tick.
 */
export function addPrescribed(lines, due) {
  if (!due.product || due.product.is_expired || lines.some((l) => l.rxItem === due.uuid)) return lines
  // In the pack prescribed (2 strips) when whole packs are due, else in base units.
  const pack = due.give_unit
  const per = pack?.base_quantity ?? 1
  const max = Math.min(due.due, Math.floor(Number(due.product.stock_quantity ?? 0) / per))
  if (max < 1) return lines
  return [
    ...lines,
    {
      id: newKey(), kind: 'product', uuid: due.product.uuid, name: pack ? `${due.product.name} — ${pack.name} of ${pack.base_quantity}` : due.product.name,
      unit_price: pack ? pack.price : due.product.price, quantity: max, max, rx: false, rxItem: due.uuid, dosage: due.dosage,
      ...(pack ? { unit_uuid: pack.uuid, unit_name: pack.name, unit_base: per } : {}),
    },
  ]
}

/** Another patient chosen: the last one's prescribed medicines leave the bill (they were theirs). */
export const withoutPrescribed = (lines) => lines.filter((l) => !l.rxItem)

/** A consultation or anything else, at the price the counter types. */
export function addCustom(lines, { kind, description, unit_price: price }) {
  return [...lines, { id: newKey(), kind, description: description.trim(), name: description.trim(), unit_price: price, quantity: 1 }]
}

/** How many of each catalogue item are on the bill, for its tile ("kind:uuid" → count). */
export function countsOnBill(lines) {
  const counts = new Map()
  for (const l of lines) if (l.uuid) counts.set(`${l.kind}:${l.uuid}`, (counts.get(`${l.kind}:${l.uuid}`) ?? 0) + l.quantity)
  return counts
}

/** The tile's −: one fewer of that item, taken from the last line that holds it. */
export function removeOne(lines, uuid, kind) {
  const at = lines.findLastIndex((l) => l.uuid === uuid && l.kind === kind)
  return at < 0 ? lines : changeQuantity(lines, lines[at].id, -1)
}

/** One more or one less; a line taken below one leaves the bill. */
export function changeQuantity(lines, id, change) {
  return lines.flatMap((l) => {
    if (l.id !== id) return [l]
    const next = l.quantity + change
    if (next < 1) return []
    if (l.max !== undefined && next > l.max) return [l]
    return [{ ...l, quantity: next }]
  })
}

/** A line's price is missing or outside its range. */
export function linePriceProblem(line) {
  if (!line.pricing) return null
  if (line.unit_price === '' || line.unit_price == null) return 'Set the price'
  const { price_type: type, price, max_price: max } = line.pricing
  if (type === 'range' && (Number(line.unit_price) < Number(price) || Number(line.unit_price) > Number(max))) return 'Outside the price range'
  return null
}

export function totals(bill) {
  const subtotal = bill.lines.reduce((sum, l) => sum + paisa(l.unit_price) * l.quantity, 0)
  const total = Math.max(0, subtotal - paisa(bill.discount))
  const paying = bill.paid === '' || bill.paid == null ? total : paisa(bill.paid)
  // Cash handed over beyond what is paid is change to give back, never a payment.
  const tendered = bill.method === 'cash' ? paisa(bill.tendered) : 0
  return {
    subtotal,
    total,
    paying,
    tendered,
    change: tendered > paying ? tendered - paying : 0,
    due: Math.max(0, total - paying),
    needsRx: bill.lines.some((l) => l.rx),
    needsPatient: bill.lines.some((l) => l.kind === 'package'),
  }
}

/** Why Charge is not ready yet, or null. */
export function billProblem(bill) {
  const t = totals(bill)
  if (bill.lines.length === 0) return 'Add something to the bill.'
  if (bill.lines.some(linePriceProblem)) return 'Set the price on every line.'
  if (t.needsPatient && !bill.patient) return 'Choose the patient: a package is kept on their file.'
  if (t.needsRx && !bill.prescription) return 'Confirm you have seen the prescription.'
  if (paisa(bill.discount) > t.subtotal) return 'The discount is more than the bill.'
  if (t.paying > t.total) return 'More than the total is being paid.'
  if (t.tendered > 0 && t.tendered < t.paying) return 'The cash received is less than the amount being paid.'
  return null
}

/** The request body for POST /clinic/invoices. */
export function invoicePayload(bill) {
  const { paying } = totals(bill)
  return {
    idempotency_key: bill.key,
    patient_uuid: bill.patient?.uuid ?? null,
    items: bill.lines.map(({ kind, uuid, description, unit_price: price, quantity, option, pricing, rxItem, unit_uuid: unitUuid }) => ({
      kind,
      uuid: uuid ?? null,
      quantity,
      ...(unitUuid ? { unit_uuid: unitUuid } : {}),
      ...(rxItem ? { prescription_item_uuid: rxItem } : {}),
      ...(kind === 'consultation' || kind === 'other' || pricing ? { unit_price: Number(price) } : {}),
      ...(description ? { description } : {}),
      ...(option ? { option } : {}),
    })),
    discount: Number(bill.discount || 0),
    paid_amount: paying / 100,
    method: paying > 0 ? bill.method : null,
    reference: bill.reference.trim() || null,
    prescription_confirmed: bill.prescription,
  }
}

/** One line saying what a treatment costs, e.g. "Rs 6,000 – 9,000" or "From Rs 13,000". */
export function priceLabel(item, money) {
  const type = item.price_type ?? 'fixed'
  const options = item.price_options ?? []
  if (type === 'on_request') return item.price_note || 'On request'
  // "Rs 6,000 – 9,000": the currency once, so it fits on a tile.
  if (type === 'range' && item.max_price != null) return `${money(item.price)} – ${money(item.max_price).replace(/^\D+/, '')}`
  if (type === 'options' && options.length > 0) {
    const prices = options.map((o) => Number(o.price))
    const low = Math.min(...prices)
    return Math.max(...prices) === low ? money(low) : `From ${money(low)}`
  }
  return money(item.price)
}
