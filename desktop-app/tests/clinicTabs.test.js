import { test } from 'node:test'
import assert from 'node:assert/strict'
import { emptyBill } from '../src/lib/clinicBill.js'
import {
  activeTab,
  addClinicTab,
  clinicTabLabel,
  closeClinicTab,
  fitClinicTabs,
  initialClinicTabs,
  isEmptyBill,
  openClinicBill,
  resetClinicBill,
  updateClinicBill,
} from '../src/lib/clinicTabs.js'

const withLine = (state, id) => updateClinicBill(state, id, { lines: [{ id: 'l1', kind: 'treatment', uuid: 't1', name: 'Facial', unit_price: 3000, quantity: 1 }] })

test('the clinic opens bill tabs as the Studio does, up to the allowance, each its own bill', () => {
  let state = initialClinicTabs()
  state = withLine(state, state.activeId)
  state = addClinicTab(state, 2)
  assert.equal(state.tabs.length, 2)
  assert.equal(activeTab(state).bill.lines.length, 0)
  // At the allowance, no more open.
  assert.equal(addClinicTab(state, 2), state)
  assert.deepEqual(state.tabs.map((t) => t.number), [1, 2])
})

test('a tab is named after its patient, and the last tab is emptied rather than closed', () => {
  let state = initialClinicTabs()
  assert.equal(clinicTabLabel(state.tabs[0]), 'Bill 1')
  state = updateClinicBill(state, state.activeId, { patient: { uuid: 'p1', name: 'Sarah Khan' } })
  assert.equal(clinicTabLabel(state.tabs[0]), 'Sarah')
  state = closeClinicTab(state, state.activeId)
  assert.equal(state.tabs.length, 1)
  assert.ok(isEmptyBill(state.tabs[0].bill))
})

test('a charged bill is reset on its own tab, with a new key, even when another tab is on screen', () => {
  let state = initialClinicTabs()
  const first = state.activeId
  state = withLine(state, first)
  const key = activeTab(state).bill.key
  state = addClinicTab(state, 3)
  state = resetClinicBill(state, first)
  const charged = state.tabs.find((t) => t.id === first)
  assert.ok(isEmptyBill(charged.bill))
  assert.notEqual(charged.bill.key, key)
  assert.notEqual(state.activeId, first)
})

test("an appointment's bill goes on a free tab, a new one if there's room, and nowhere when every tab holds a bill", () => {
  const appointment = { ...emptyBill(), patient: { uuid: 'p2', name: 'Ayesha' } }
  const start = initialClinicTabs()
  const state = withLine(start, start.activeId)

  const opened = openClinicBill(state, 2, appointment)
  assert.equal(opened.tabs.length, 2)
  assert.equal(activeTab(opened).bill.patient.name, 'Ayesha')
  // The first bill is kept.
  assert.equal(opened.tabs[0].bill.lines.length, 1)
  assert.equal(openClinicBill(opened, 2, appointment), null)
})

test('an allowance lowered by the admin closes empty tabs, never one with a bill', () => {
  let state = initialClinicTabs()
  state = withLine(state, state.activeId)
  state = addClinicTab(state, 3)
  state = addClinicTab(state, 3)
  const fitted = fitClinicTabs(state, 1)
  // The active (empty, newest) tab stays on screen; the other empty one goes; the bill stays.
  assert.equal(fitted.tabs.length, 2)
  assert.ok(fitted.tabs.some((t) => t.bill.lines.length === 1))
})
