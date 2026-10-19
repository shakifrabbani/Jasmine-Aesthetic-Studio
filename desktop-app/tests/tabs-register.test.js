import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addTab, canAddTab, closeTab, finishBill, fitToLimit, initialTabs, isEmptyCart, overLimit, restoreTabs, selectTab, tabLabel, updateCart } from '../src/lib/tabs.js'
import { amountProblem, closingDifference, drawerFigures, provisionalInvoice, sessionTransactions } from '../src/lib/register.js'
import { KIND } from '../src/lib/outbox.js'

const withBill = (state, id, name) => updateCart(state, id, (c) => ({ ...c, customer: { ...c.customer, name }, lines: [{ id: 'l', label: 'Gel', unitPrice: 3000 }] }))

// ---- Billing tabs -------------------------------------------------------------

test('a till opens tabs up to its allowance and no further', () => {
  let s = initialTabs()
  s = addTab(s, 3)
  s = addTab(s, 3)
  assert.equal(s.tabs.length, 3)
  assert.equal(canAddTab(s, 3), false)
  assert.equal(addTab(s, 3), s)
  assert.deepEqual(s.tabs.map((t) => t.number), [1, 2, 3])
  assert.equal(s.activeId, s.tabs[2].id)
  // No hard-coded ceiling: whatever the admin allows.
  let big = initialTabs()
  for (let i = 0; i < 39; i += 1) big = addTab(big, 40)
  assert.equal(big.tabs.length, 40)
})

test('each tab keeps its own bill; switching loses nothing', () => {
  let s = addTab(initialTabs(), 3)
  const [a, b] = s.tabs
  s = withBill(s, a.id, 'Ayesha Khan')
  s = withBill(s, b.id, 'Hina')
  s = selectTab(s, a.id)
  assert.equal(s.tabs[0].cart.customer.name, 'Ayesha Khan')
  assert.equal(s.tabs[1].cart.customer.name, 'Hina')
  assert.equal(tabLabel(s.tabs[0]), 'Ayesha')
  assert.equal(tabLabel({ number: 4, cart: {} }), 'Bill 4')
})

test('lowering the allowance never throws a bill away', () => {
  let s = initialTabs()
  for (let i = 0; i < 4; i += 1) s = addTab(s, 5)
  s = withBill(s, s.tabs[1].id, 'Ayesha')
  s = withBill(s, s.tabs[3].id, 'Hina')
  s = withBill(s, s.tabs[4].id, 'Sara')

  const cut = fitToLimit(s, 2) // admin lowers it to 2
  assert.equal(cut.tabs.length, 3, 'three bills are kept even though only two tabs are allowed')
  assert.deepEqual(cut.tabs.map((t) => t.cart.customer.name), ['Ayesha', 'Hina', 'Sara'])
  assert.equal(overLimit(cut, 2), true)
  assert.equal(canAddTab(cut, 2), false)

  // Charging one bill closes its tab while over the allowance.
  const after = finishBill(cut, cut.tabs[0].id, 2)
  assert.deepEqual(after.tabs.map((t) => t.cart.customer.name), ['Hina', 'Sara'])
  assert.equal(overLimit(after, 2), false)
})

test('restored tabs come back as saved; junk falls back to one empty bill', () => {
  let s = addTab(initialTabs(), 3)
  s = withBill(s, s.tabs[1].id, 'Ayesha')
  const restored = restoreTabs(JSON.parse(JSON.stringify(s)), 3)
  assert.deepEqual(restored, s)
  for (const junk of [null, {}, { tabs: [] }, { tabs: [null, 5] }]) assert.equal(restoreTabs(junk, 3).tabs.length, 1)
})

test('a bill charged just before the till stopped never comes back as open', () => {
  let s = addTab(initialTabs(), 3)
  s = withBill(s, s.tabs[0].id, 'Ayesha')
  s = updateCart(s, s.tabs[0].id, (c) => ({ ...c, saleKey: { fingerprint: 'f', key: 'charged-1' } }))
  s = withBill(s, s.tabs[1].id, 'Hina')
  s = updateCart(s, s.tabs[1].id, (c) => ({ ...c, saleKey: { fingerprint: 'g', key: 'refused-or-unsent' } }))
  // The saved copy still has Ayesha's bill; the outbox says it was charged.
  const restored = restoreTabs(JSON.parse(JSON.stringify(s)), 3, ['charged-1'])
  assert.equal(isEmptyCart(restored.tabs[0].cart), true)
  assert.equal(restored.tabs[1].cart.customer.name, 'Hina')
})

test('the last tab is emptied, not closed; closing another moves to its neighbour', () => {
  const one = withBill(initialTabs(), initialTabs().tabs[0].id, 'x')
  const solo = closeTab(one, one.tabs[0].id)
  assert.equal(solo.tabs.length, 1)
  let s = addTab(addTab(initialTabs(), 3), 3)
  const middle = s.tabs[1].id
  s = selectTab(s, middle)
  s = closeTab(s, middle)
  assert.equal(s.tabs.length, 2)
  assert.equal(s.activeId, s.tabs[0].id)
  assert.equal(isEmptyCart(s.tabs[0].cart), true)
})

// ---- Counter arithmetic -------------------------------------------------------

const row = (kind, payload, status = 'pending', extra = {}) => ({ kind, payload, status, session_ref: 'day', client_uuid: `${kind}-${Math.random()}`, ...extra })

test("the brief's example: 5,000 + 20,000 + 3,000 + 2,000 − 1,000 − 4,000 = 25,000", () => {
  const session = {
    client_uuid: 'day',
    opening_cash: 5000,
    figures_at: '2026-10-18T10:00:00Z',
    figures: { opening_cash: 5000, cash_collected: 20000, cash_in: 0, cash_out: 0, expenses: 0, cash_refunded: 1000 },
  }
  const rows = [
    row(KIND.collect, { amount: 3000, payment_method: 'cash' }), // earlier bill recovered, offline
    row(KIND.movement, { type: 'cash_in', amount: 2000 }),
    row(KIND.movement, { type: 'cash_out', amount: 4000 }),
    row(KIND.checkout, { payment_method: 'card' }, 'pending', { meta: { total: 9000 } }), // card: not drawer cash
    row(KIND.checkout, { payment_method: 'cash' }, 'synced', { synced_at: '2026-10-18T09:00:00Z', meta: { cashAmount: 5000 } }), // already in the figures
    row(KIND.checkout, { payment_method: 'cash' }, 'rejected', { meta: { cashAmount: 7000 } }), // refused: not counted
  ]
  const f = drawerFigures(session, rows)
  assert.equal(f.expected, 25000)
  assert.equal(f.cashCollected, 23000)
  assert.equal(f.unsynced, 4)
})

test('offline from the start: the opening cash plus everything taken', () => {
  const session = { client_uuid: 'day', opening_cash: 1000, figures: null }
  const rows = [row(KIND.checkout, { payment_method: 'cash', amount_paid: 2500 }), row(KIND.movement, { type: 'expense', amount: 300 })]
  assert.equal(drawerFigures(session, rows).expected, 3200)
})

test('a close lists every transaction of its session, and the shortage or overage', () => {
  const rows = [row(KIND.open, {}, 'synced', { client_uuid: 'day', session_ref: 'day' }), row(KIND.checkout, {}, 'pending', { client_uuid: 'a' }), row(KIND.collect, {}, 'synced', { client_uuid: 'b' }), row(KIND.checkout, {}, 'dismissed', { client_uuid: 'c' }), row(KIND.movement, {}, 'pending', { client_uuid: 'd', session_ref: 'other' })]
  assert.deepEqual(sessionTransactions(rows, 'day'), ['a', 'b'])
  assert.deepEqual(closingDifference(9500, 10000), { difference: -500, needsReason: true, kind: 'short' })
  assert.deepEqual(closingDifference('10200', 10000), { difference: 200, needsReason: true, kind: 'over' })
  assert.deepEqual(closingDifference(10000, 10000), { difference: 0, needsReason: false, kind: 'exact' })
  assert.equal(amountProblem('0', { allowZero: true }), null)
  for (const bad of ['', '-1', 'abc', '0']) assert.notEqual(amountProblem(bad), null, bad)
})

test('an offline receipt is the bill as charged, marked provisional', () => {
  const inv = provisionalInvoice({
    lines: [{ label: 'Gel Manicure', unitPrice: 3000 }, { label: 'Nail Art', unitPrice: '1500' }],
    customer: { name: 'Ayesha', phone: '03001234567' },
    staffName: 'Sana',
    subtotal: 4500,
    discountAmount: 450,
    total: 4050,
    paid: 4050,
    recordedAt: '2026-10-18T10:00:00Z',
    reference: 'abcd1234-ffff',
  })
  assert.equal(inv.provisional, true)
  assert.equal(inv.invoice_number, 'OFFLINE-ABCD1234')
  assert.equal(inv.items[1].amount, 1500)
  assert.equal(inv.remaining_amount, 0)
  assert.equal(inv.served_by.name, 'Sana')
})

test("the till's session follows the server's, except a Day Open still on its way", async () => {
  const { reconcileCounter } = await import('../src/lib/register.js')
  const server = { uuid: 'srv-1', status: 'open', opening_cash: 5000, opened_at: '2026-10-18T06:00:00Z', counter: { name: 'Counter 1' }, figures: { expected_cash: 7000 } }

  // Nothing local: the server's open session is adopted (e.g. after a reinstall).
  const adopted = reconcileCounter(null, server).session
  assert.deepEqual([adopted.client_uuid, adopted.server_uuid, adopted.figures.expected_cash], ['srv-1', 'srv-1', 7000])

  // The till's own, confirmed: keeps its id, takes the fresh figures.
  const own = { client_uuid: 'local-1', server_uuid: 'srv-1', status: 'open', opening_cash: 5000 }
  assert.equal(reconcileCounter(own, server).session.client_uuid, 'local-1')

  // Opened offline, not yet synced: kept whatever the server says.
  const unsent = { client_uuid: 'local-2', server_uuid: null, status: 'open', opening_cash: 0 }
  assert.equal(reconcileCounter(unsent, server).session, unsent)
  assert.equal(reconcileCounter(unsent, null).session, unsent)

  // Closed from the admin panel: dropped, and the till is told.
  assert.deepEqual(reconcileCounter(own, null), { session: null, closedElsewhere: true })
  assert.deepEqual(reconcileCounter(null, null), { session: null, closedElsewhere: false })
})
