import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addCustom, addItem, addPrescribed, baseOnBill, billProblem, changeQuantity, countsOnBill, emptyBill, groupByCategory, invoicePayload, linePriceProblem, removeOne, totals, withoutPrescribed } from '../src/lib/clinicBill.js'

const facial = { uuid: 't1', name: 'HydraFacial', price: '6000.00', price_type: 'fixed' }
const range = { uuid: 't2', name: 'Laser', price: '6000.00', max_price: '9000.00', price_type: 'range' }
const options = { uuid: 't3', name: 'PRP', price: '5000.00', price_type: 'options', price_options: [{ name: 'Face', price: 5000 }, { name: 'Scalp', price: 8000 }] }
const onRequest = { uuid: 't4', name: 'Filler', price: '0.00', price_type: 'on_request' }
const cream = { uuid: 'p1', name: 'Cream', price: '1500.00', stock_quantity: 2, requires_prescription: true }
const bill = (patch) => ({ ...emptyBill(), ...patch })

test('a fixed-price item is counted up; one with a price to choose is its own line', () => {
  let lines = addItem(addItem([], facial, 'treatment'), facial, 'treatment')
  assert.deepEqual(lines.map((l) => l.quantity), [2])
  lines = addItem(addItem(lines, options, 'treatment'), options, 'treatment')
  assert.equal(lines.length, 3)
  assert.deepEqual([lines[1].option, lines[1].unit_price], ['Face', 5000])
})

test('stock is the most a product can be billed, and the last one taken off removes the line', () => {
  let lines = [cream, cream, cream].reduce((list, item) => addItem(list, item, 'product'), [])
  assert.equal(lines[0].quantity, 2)
  lines = changeQuantity(lines, lines[0].id, 1)
  assert.equal(lines[0].quantity, 2)
  lines = changeQuantity(changeQuantity(lines, lines[0].id, -1), lines[0].id, -1)
  assert.deepEqual(lines, [])
})

test('cash handed over beyond the bill is change, not payment; nobody can pay more than the bill', () => {
  const lines = addItem([], facial, 'treatment')
  const cash = bill({ lines, tendered: '7000' })
  assert.deepEqual([totals(cash).paying, totals(cash).change], [600000, 100000])
  assert.equal(invoicePayload(cash).paid_amount, 6000)
  assert.equal(billProblem(cash), null)
  // Paying now (a part payment) above the bill is refused, whatever the method.
  assert.match(billProblem(bill({ lines, paid: '7000' })), /More than the total/)
  assert.match(billProblem(bill({ lines, paid: '7000', method: 'card' })), /More than the total/)
  // Less cash than is being paid is a mistake, not a part payment (that is chosen on its own).
  assert.match(billProblem(bill({ lines, tendered: '5000' })), /cash received is less/)
  assert.equal(billProblem(bill({ lines, tendered: '1000', paid: '1000' })), null)
  // A card has no cash handed over: no change.
  assert.equal(totals(bill({ lines, tendered: '7000', method: 'card' })).change, 0)
})

test("a tile shows how many of its item are on the bill, and its − takes one off", () => {
  let lines = addItem(addItem([], facial, 'treatment'), facial, 'treatment')
  assert.equal(countsOnBill(lines).get(`treatment:${facial.uuid}`), 2)
  lines = removeOne(lines, facial.uuid, 'treatment')
  assert.equal(countsOnBill(lines).get(`treatment:${facial.uuid}`), 1)
  lines = removeOne(lines, facial.uuid, 'treatment')
  assert.deepEqual(lines, [])
  assert.deepEqual(removeOne([], 'nothing', 'treatment'), [])
})

test('a part payment leaves the rest due, and nothing paid sends no method', () => {
  const lines = addItem([], facial, 'treatment')
  assert.equal(totals(bill({ lines, paid: '2500', discount: '500' })).due, 300000)
  const unpaid = invoicePayload(bill({ lines, paid: '0' }))
  assert.deepEqual([unpaid.paid_amount, unpaid.method], [0, null])
})

test('charge waits for prices, the patient of a package and the prescription', () => {
  assert.match(billProblem(bill({})), /Add something/)
  assert.match(billProblem(bill({ lines: addItem([], onRequest, 'treatment') })), /price on every line/)
  const [line] = addItem([], range, 'treatment')
  assert.equal(linePriceProblem(line), null)
  assert.match(linePriceProblem({ ...line, unit_price: '9500' }), /Outside/)
  const pack = addItem([], { uuid: 'k1', name: 'Laser x6', price: '30000' }, 'package')
  assert.match(billProblem(bill({ lines: pack })), /patient/)
  assert.equal(billProblem(bill({ lines: pack, patient: { uuid: 'u' } })), null)
  const rx = addItem([], cream, 'product')
  assert.match(billProblem(bill({ lines: rx })), /prescription/)
  assert.equal(billProblem(bill({ lines: rx, prescription: true })), null)
})

test('only prices the counter chooses are sent; the server prices the rest', () => {
  const lines = addCustom(addItem(addItem([], facial, 'treatment'), options, 'treatment'), { kind: 'consultation', description: ' Consultation ', unit_price: '2000' })
  const { items } = invoicePayload(bill({ lines }))
  assert.equal('unit_price' in items[0], false)
  assert.deepEqual([items[1].option, items[1].unit_price], ['Face', 5000])
  assert.deepEqual([items[2].description, items[2].unit_price, items[2].uuid], ['Consultation', 2000, null])
})

test('every bill has its own key', () => {
  assert.notEqual(emptyBill().key, emptyBill().key)
})

test("treatments stand under their categories in the clinic's order", () => {
  const items = [{ name: 'Full Face', category: 'Laser Hair Removal' }, { name: 'PRP', category: 'PRP' }, { name: 'Loose' }, { name: 'Arms', category: 'Laser Hair Removal' }]
  const groups = groupByCategory(items, [{ name: 'PRP' }, { name: 'Laser Hair Removal' }])
  assert.deepEqual(groups.map((g) => [g.name, g.items.length]), [['PRP', 1], ['Laser Hair Removal', 2], ['', 1]])
})

const prescribed = (over = {}) => ({
  uuid: 'rx-1', name: 'Tretinoin cream', dosage: 'At night', due: 3, quantity: 3, dispensed_quantity: 0,
  product: { uuid: 'p-tret', name: 'Tretinoin cream', price: '1200.00', stock_quantity: 10, is_expired: false, requires_prescription: true },
  ...over,
})

test("a prescribed medicine is its own line, as many as are due and in stock, sent against the prescription with no tick needed", () => {
  let lines = addPrescribed([], prescribed())
  assert.equal(lines.length, 1)
  assert.deepEqual([lines[0].quantity, lines[0].max, lines[0].rxItem, lines[0].rx], [3, 3, 'rx-1', false])
  // Added twice, still one line; a tap on its tile is one more over the counter, on a line of its own.
  lines = addPrescribed(lines, prescribed())
  lines = addItem(lines, { uuid: 'p-tret', name: 'Tretinoin cream', price: '1200.00', stock_quantity: 10, requires_prescription: true }, 'product')
  assert.equal(lines.length, 2)

  const bill = { ...emptyBill(), patient: { uuid: 'pat-1' }, lines: lines.slice(0, 1) }
  assert.equal(billProblem(bill), null)
  assert.equal(invoicePayload(bill).items[0].prescription_item_uuid, 'rx-1')
  // The over-the-counter one still needs the prescription seen.
  assert.equal(billProblem({ ...bill, lines }), 'Confirm you have seen the prescription.')
})

test('a prescribed medicine is held to the stock, and none is added when out of stock, expired or not ours', () => {
  assert.equal(addPrescribed([], prescribed({ product: { ...prescribed().product, stock_quantity: 2 } }))[0].quantity, 2)
  assert.deepEqual(addPrescribed([], prescribed({ product: { ...prescribed().product, stock_quantity: 0 } })), [])
  assert.deepEqual(addPrescribed([], prescribed({ product: { ...prescribed().product, is_expired: true } })), [])
  assert.deepEqual(addPrescribed([], prescribed({ product: null })), [])
})

test("choosing another patient takes the last one's prescribed medicines off the bill", () => {
  const lines = addItem(addPrescribed([], prescribed()), facial, 'treatment')
  assert.deepEqual(withoutPrescribed(lines).map((l) => l.name), [facial.name])
})

const paracetamol = {
  uuid: 'p-para', name: 'Paracetamol', price: '6.00', base_unit: 'tablet', stock_quantity: 1050, sellable_quantity: 1000, requires_prescription: false,
  units: [{ uuid: 'u-strip', name: 'Strip', base_quantity: 10, price: '60.00' }, { uuid: 'u-box', name: 'Box', base_quantity: 100, price: '500.00' }],
}

test('a medicine by the tablet, the strip or the box: one line per pack, counted in tablets, sent with its pack', () => {
  const strip = paracetamol.units[0]
  let lines = addItem([], paracetamol, 'product', strip)
  lines = addItem(lines, paracetamol, 'product', strip)
  lines = addItem(lines, paracetamol, 'product')
  lines = addItem(lines, paracetamol, 'product', paracetamol.units[1])
  assert.deepEqual(lines.map((l) => [l.unit_name ?? 'tablet', l.quantity, l.unit_price]), [['Strip', 2, '60.00'], ['tablet', 1, '6.00'], ['Box', 1, '500.00']])
  // 2 strips + 1 tablet + 1 box = 121 tablets; only good stock (1,000, not the 50 expired) can be sold.
  assert.equal(baseOnBill(lines).get('p-para'), 121)
  assert.equal(lines[0].max, 100)
  assert.equal(lines[1].max, 1000)
  const bill = { ...emptyBill(), lines }
  assert.equal(totals(bill).subtotal, (120 + 6 + 500) * 100)
  assert.deepEqual(invoicePayload(bill).items.map((i) => [i.unit_uuid ?? null, i.quantity]), [['u-strip', 2], [null, 1], ['u-box', 1]])
})

test('a prescription written in strips goes on the bill in strips', () => {
  const due = { uuid: 'rx-2', due: 2, dosage: 'One every 8 hours', give_unit: { uuid: 'u-strip', name: 'Strip', base_quantity: 10, price: '60.00' }, product: { ...paracetamol, stock_quantity: 1000 } }
  const [line] = addPrescribed([], due)
  assert.deepEqual([line.unit_uuid, line.quantity, line.unit_base, line.unit_price, line.max], ['u-strip', 2, 10, '60.00', 2])
  assert.equal(invoicePayload({ ...emptyBill(), lines: [line] }).items[0].prescription_item_uuid, 'rx-2')
  // Not enough for whole strips: none goes on.
  assert.deepEqual(addPrescribed([], { ...due, product: { ...due.product, stock_quantity: 9 } }), [])
})
