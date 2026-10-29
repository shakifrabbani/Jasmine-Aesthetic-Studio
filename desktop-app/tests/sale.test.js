import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MAX_SERVICE_QUANTITY, billSubtotal, checkoutSale, clampQuantity, couponBillKey, isCurrentQuote, lineAmount, lineQuantity, normalizePhone, phoneProblem, priceProblem, saleProblems, serviceCounts, servicesSubtotal, stockProblem } from '../src/lib/sale.js'
import { provisionalInvoice } from '../src/lib/register.js'

const gel = { serviceUuid: 'gel', label: 'Gel Manicure', unitPrice: 3000, catalogPrice: 3000, priceEditable: false }
const art = { serviceUuid: 'art', label: 'Freehand Art', unitPrice: 1500, catalogPrice: 1500, priceEditable: true }
const complete = { customer: { name: 'Ayesha', phone: '0300 1234567' }, staffUuid: 'sana', lines: [gel] }

test('a number is the same client however it is typed (as the server folds it)', () => {
  for (const typed of ['03001234567', '0300-1234567', '+92 300 1234567', '0092 300 1234567', '923001234567']) {
    assert.equal(normalizePhone(typed), '03001234567', typed)
  }
  assert.notEqual(normalizePhone('03001234567'), normalizePhone('03001234568'))
  assert.equal(normalizePhone('0000000000'), '0000000000')
})

test('only a real phone number is accepted', () => {
  for (const ok of ['03001234567', '+92 300 1234567', '(042) 3576-1234']) assert.equal(phoneProblem(ok), null, ok)
  for (const bad of ['', '   ', 'abc', '12345', '0300 12x4567', '0000000000', '1234567890123456']) assert.notEqual(phoneProblem(bad), null, bad)
})

test('name, phone and served by are each required, and the typed values are not touched', () => {
  assert.deepEqual(saleProblems(complete), {})

  const problems = saleProblems({ customer: { name: '   ', phone: '' }, staffUuid: '', lines: [gel] })
  assert.deepEqual(Object.keys(problems).sort(), ['name', 'phone', 'staff'])

  // Served by must be someone on the team list.
  assert.ok(saleProblems({ ...complete, staffUuids: ['hira'] }).staff)
  assert.deepEqual(saleProblems({ ...complete, staffUuids: ['sana'] }), {})
})

test('an empty bill or an impossible open price cannot be charged', () => {
  assert.ok(saleProblems({ ...complete, lines: [] }).lines)
  for (const price of ['', '0', '-5', 'abc', 100000000]) {
    assert.ok(saleProblems({ ...complete, lines: [{ ...art, unitPrice: price }] }).lines, String(price))
  }
  assert.equal(priceProblem('2750'), null)
})

test('only an open-price line ever sends a price of its own', () => {
  const locked = { ...gel, unitPrice: 1 } // tampered on screen — never sent
  const sale = checkoutSale({ ...complete, lines: [locked, { ...art, unitPrice: '2750' }] })

  assert.deepEqual(sale.service_uuids, ['gel', 'art'])
  assert.deepEqual(sale.service_prices, [null, 2750])
  assert.equal(checkoutSale(complete).service_prices, undefined, 'menu prices send nothing')
  assert.equal(sale.custom_items, undefined)
  assert.equal(sale.name, 'Ayesha')
  assert.equal(sale.staff_uuid, 'sana')
})

test('a bill is discounted only by a coupon — the till sends no discount of its own', () => {
  const plain = checkoutSale({ ...complete })
  assert.equal('discount_percent' in plain || 'discount_amount' in plain, false)
  assert.equal(plain.coupon_code, undefined)

  // Even a caller still holding an old tab's discount can't send one.
  const old = checkoutSale({ ...complete, discount: { mode: 'percent', value: '50' }, couponCode: 'WELCOME10' })
  assert.equal(old.coupon_code, 'WELCOME10')
  assert.equal('discount_percent' in old || 'discount_amount' in old, false)
})

test('a coupon quote stands only for the bill it was worked out for', () => {
  const billKey = couponBillKey(checkoutSale({ ...complete, lines: [gel, art] }))
  const quote = { code: 'WELCOME10', discount: 750, billKey }

  assert.equal(isCurrentQuote(quote, billKey), true)
  // Every line removed, then a different one added: a different bill, so the old discount is out of date.
  assert.equal(isCurrentQuote(quote, couponBillKey(checkoutSale({ ...complete, lines: [] }))), false)
  assert.equal(isCurrentQuote(quote, couponBillKey(checkoutSale({ ...complete, lines: [art] }))), false)
  // An open price changed, or another client (per-client limits): out of date too.
  assert.equal(isCurrentQuote(quote, couponBillKey(checkoutSale({ ...complete, lines: [gel, { ...art, unitPrice: 9000 }] }))), false)
  assert.equal(isCurrentQuote(quote, couponBillKey(checkoutSale({ ...complete, customer: { name: 'B', phone: '0321 1111111' }, lines: [gel, art] }))), false)
  assert.equal(isCurrentQuote(null, billKey), false)
})

// ---- Products: a quantity each, next to services and deals -----------------

const stone = { productUuid: 'stone', label: 'Nail Stone', unitPrice: 50, catalogPrice: 50, quantity: 10 }
const polish = { productUuid: 'polish', label: 'Gel Polish', unitPrice: 800, catalogPrice: 800, quantity: 1 }

test('a product line is its price times its quantity; a service line is its price', () => {
  assert.equal(lineAmount(stone), 500)
  assert.equal(lineAmount(gel), 3000)
  assert.equal(billSubtotal([gel, stone, polish]), 4300)
  assert.equal(billSubtotal([]), 0)
})

test('only the services count towards what a coupon can discount', () => {
  assert.equal(servicesSubtotal([gel, stone, polish]), 3000)
  assert.equal(servicesSubtotal([stone]), 0)
})

test('a quantity is whole units, from 1 up to what a bill line can hold', () => {
  assert.equal(clampQuantity('7'), 7)
  assert.equal(clampQuantity(3.9), 3)
  for (const bad of ['', 'abc', 0, -4, null, undefined]) assert.equal(clampQuantity(bad), 1, String(bad))
  assert.equal(clampQuantity(5000), 999)
})

test('the checkout body keeps services and products apart and sends each product once with its quantity', () => {
  const body = checkoutSale({ lines: [gel, stone, art, polish], customer: complete.customer, staffUuid: 'sana' })

  assert.deepEqual(body.service_uuids, ['gel', 'art'])
  assert.equal(body.service_prices, undefined, 'no open price was changed')
  assert.deepEqual(body.products, [
    { uuid: 'stone', quantity: 10, unit_price: 50 },
    { uuid: 'polish', quantity: 1, unit_price: 800 },
  ])
})

test('open prices stay aligned with the service lines even when products sit between them', () => {
  const typed = { ...art, unitPrice: 1750 }
  const body = checkoutSale({ lines: [stone, gel, typed], customer: complete.customer, staffUuid: 'sana' })

  assert.deepEqual(body.service_uuids, ['gel', 'art'])
  assert.deepEqual(body.service_prices, [null, 1750])
})

test('a bill of products alone has no services and no price list', () => {
  const body = checkoutSale({ lines: [stone], customer: complete.customer, staffUuid: 'sana' })

  assert.deepEqual(body.service_uuids, [])
  assert.equal(body.service_prices, undefined)
  assert.equal(body.products.length, 1)
  assert.equal(checkoutSale({ lines: [gel], customer: complete.customer, staffUuid: 'sana' }).products, undefined)
})

test('a coupon quote follows the services — a different quantity of a product does not void it', () => {
  const key = (lines) => couponBillKey(checkoutSale({ lines, customer: complete.customer, staffUuid: 'sana' }))

  assert.equal(key([gel, stone]), key([gel, { ...stone, quantity: 25 }]))
  assert.notEqual(key([gel, stone]), key([gel, art, stone]))
})

test('a bill of products alone can be charged, and an impossible quantity cannot', () => {
  assert.deepEqual(saleProblems({ ...complete, lines: [stone] }), {})
  assert.ok(saleProblems({ ...complete, lines: [] }).lines.includes('product'))

  for (const quantity of ['', '0', '-2', '1.5', 'x', 1000]) {
    assert.ok(saleProblems({ ...complete, lines: [{ ...stone, quantity }] }).lines, String(quantity))
  }
})

test('the shelf cannot be oversold online, but an offline sale is taken and left for the server to flag', () => {
  assert.equal(stockProblem(stone, 10), null)
  assert.match(stockProblem(stone, 4), /Only 4 of Nail Stone in stock/)
  assert.match(stockProblem(stone, 0), /out of stock/)
  assert.equal(stockProblem(stone, null), null, 'stock that is not counted never blocks')
  assert.equal(stockProblem(gel, 0), null, 'services have no stock')

  const stockOf = () => 4
  assert.ok(saleProblems({ ...complete, lines: [stone], stockOf }).lines)
  assert.deepEqual(saleProblems({ ...complete, lines: [stone], stockOf, offline: true }), {})
})

test('an offline receipt lists a product with its quantity and line total', () => {
  const invoice = provisionalInvoice({
    lines: [gel, stone], customer: { name: 'Ayesha', phone: '03001234567' }, staffName: 'Sana', discountAmount: 0, subtotal: 3500, total: 3500, paid: 3500,
    recordedAt: '2026-10-22T10:00:00Z', reference: 'abcdef12-0000',
  })

  assert.deepEqual(invoice.items.map((i) => [i.description, i.quantity, i.unit_price, i.amount]), [
    ['Gel Manicure', 1, 3000, 3000],
    ['Nail Stone', 10, 50, 500],
  ])
})

// ── The same service more than once ──────────────────────────────────────────

const twoGels = { ...gel, quantity: 2 }

test('a service on the bill twice is its price twice, and counts in full towards a coupon', () => {
  assert.equal(lineAmount(twoGels), 6000)
  assert.equal(billSubtotal([twoGels, art]), 7500)
  assert.equal(servicesSubtotal([twoGels, stone]), 6000)
})

test('a line saved before quantities existed is one of it', () => {
  assert.equal(lineQuantity(gel), 1)
  assert.equal(lineQuantity({ ...gel, quantity: undefined }), 1)
  assert.equal(lineAmount(gel), 3000)
  assert.deepEqual(saleProblems(complete), {})
})

test('the checkout sends a service once for every time it is on the bill, with its prices aligned', () => {
  const sale = checkoutSale({ ...complete, lines: [{ ...gel, quantity: 3 }, { ...art, quantity: 2, unitPrice: '2750' }, stone] })

  assert.deepEqual(sale.service_uuids, ['gel', 'gel', 'gel', 'art', 'art'])
  assert.deepEqual(sale.service_prices, [null, null, null, 2750, 2750])
  // A product keeps its own quantity and is not repeated.
  assert.deepEqual(sale.products, [{ uuid: 'stone', quantity: 10, unit_price: 50 }])
  assert.deepEqual(checkoutSale({ ...complete, lines: [twoGels] }).service_uuids, ['gel', 'gel'])
  assert.equal(checkoutSale({ ...complete, lines: [twoGels] }).service_prices, undefined)
})

test('how many of each service are on the bill is counted across its lines', () => {
  const counts = serviceCounts([{ ...gel, quantity: 2 }, art, { ...gel, id: 'legacy-duplicate' }, stone])

  assert.equal(counts.get('gel'), 3, 'a bill saved with the old one-line-per-tap shape still adds up')
  assert.equal(counts.get('art'), 1)
  assert.equal(counts.has('stone'), false)
})

test('a service quantity is whole units from 1 to 20, and anything else cannot be charged', () => {
  assert.equal(MAX_SERVICE_QUANTITY, 20)
  assert.deepEqual(saleProblems({ ...complete, lines: [{ ...gel, quantity: 20 }] }), {})
  for (const bad of [0, -1, 21, 2.5, '', 'abc']) {
    assert.ok(saleProblems({ ...complete, lines: [{ ...gel, quantity: bad }] }).lines, String(bad))
  }
  assert.equal(lineQuantity({ ...gel, quantity: 500 }), 20, 'a bill line never goes past what a till should sell')
  assert.equal(clampQuantity(500, 20), 20)
})

test('changing how many of a service are on the bill voids a coupon quote made for the old bill', () => {
  const one = couponBillKey(checkoutSale({ ...complete, lines: [gel] }))
  const two = couponBillKey(checkoutSale({ ...complete, lines: [twoGels] }))

  assert.notEqual(one, two)
  assert.ok(isCurrentQuote({ billKey: two }, two))
  assert.equal(isCurrentQuote({ billKey: one }, two), false)
})

test('an offline receipt shows a repeated service with its quantity and line total', () => {
  const invoice = provisionalInvoice({
    lines: [twoGels], customer: { name: 'Ayesha', phone: '03001234567' }, staffName: 'Sana', discountAmount: 0, subtotal: 6000, total: 6000, paid: 6000,
    recordedAt: '2026-10-22T10:00:00Z', reference: 'abcdef12-0000',
  })

  assert.deepEqual(invoice.items.map((i) => [i.description, i.quantity, i.unit_price, i.amount]), [['Gel Manicure', 2, 3000, 6000]])
})
