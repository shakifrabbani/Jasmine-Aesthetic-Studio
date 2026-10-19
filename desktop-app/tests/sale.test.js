import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checkoutSale, couponBillKey, isCurrentQuote, normalizePhone, phoneProblem, priceProblem, saleProblems } from '../src/lib/sale.js'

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
