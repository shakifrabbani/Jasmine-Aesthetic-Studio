/**
 * The Skin Clinic's bill tabs, as the Studio's (lib/tabs.js): several bills
 * open at once, one per patient being seen, up to the allowance the admin set
 * for this login (POS session → tabs.limit). The clinic bills online, so its
 * tabs live in memory; a bill on a tab is never thrown away without asking.
 *
 * Kept free of React so it can be tested on its own (tests/clinicTabs.test.js).
 */
import { emptyBill } from './clinicBill.js'

/** A bill with nothing on it worth keeping. */
export const isEmptyBill = (bill) => !bill || ((bill.lines ?? []).length === 0 && !bill.patient)

const newTab = (number, bill = emptyBill()) => ({ id: `clinic-${Date.now().toString(36)}-${number}-${Math.random().toString(36).slice(2, 7)}`, number, bill })

export const initialClinicTabs = () => {
  const tab = newTab(1)
  return { tabs: [tab], activeId: tab.id }
}

const nextNumber = (tabs) => {
  const used = new Set(tabs.map((t) => t.number))
  let n = 1
  while (used.has(n)) n += 1
  return n
}

export const activeTab = (state) => state.tabs.find((t) => t.id === state.activeId) ?? state.tabs[0]

export const canAddClinicTab = (state, limit) => state.tabs.length < Math.max(1, limit)

export function addClinicTab(state, limit, bill) {
  if (!canAddClinicTab(state, limit)) return state
  const tab = newTab(nextNumber(state.tabs), bill)
  return { tabs: [...state.tabs, tab], activeId: tab.id }
}

export const selectClinicTab = (state, id) => (state.tabs.some((t) => t.id === id) ? { ...state, activeId: id } : state)

/** The last tab is never closed: it is emptied instead. */
export function closeClinicTab(state, id) {
  if (state.tabs.length <= 1) return { ...state, tabs: state.tabs.map((t) => (t.id === id ? { ...t, bill: emptyBill() } : t)) }
  const index = state.tabs.findIndex((t) => t.id === id)
  if (index < 0) return state
  const tabs = state.tabs.filter((t) => t.id !== id)
  return { tabs, activeId: state.activeId === id ? tabs[Math.max(0, index - 1)].id : state.activeId }
}

export function updateClinicBill(state, id, patch) {
  return { ...state, tabs: state.tabs.map((t) => (t.id === id ? { ...t, bill: { ...t.bill, ...(typeof patch === 'function' ? patch(t.bill) : patch) } } : t)) }
}

/** After a charge or Clear bill: a fresh bill, with a new key, on that tab. */
export const resetClinicBill = (state, id) => ({ ...state, tabs: state.tabs.map((t) => (t.id === id ? { ...t, bill: emptyBill() } : t)) })

/**
 * Puts a bill made elsewhere (an appointment's check-out) on a tab: the active
 * one if it is empty, else another empty one, else a new tab. Null when every
 * tab holds a bill and no more may open: the caller asks before replacing one.
 */
export function openClinicBill(state, limit, bill) {
  const active = activeTab(state)
  if (isEmptyBill(active.bill)) return updateClinicBill(state, active.id, () => bill)
  const empty = state.tabs.find((t) => isEmptyBill(t.bill))
  if (empty) return updateClinicBill({ ...state, activeId: empty.id }, empty.id, () => bill)
  return canAddClinicTab(state, limit) ? addClinicTab(state, limit, bill) : null
}

/** Over the allowance (an admin lowered it)? Empty tabs beyond it close; a tab with a bill stays. */
export function fitClinicTabs(state, limit) {
  const max = Math.max(1, limit)
  if (state.tabs.length <= max) return state
  const removable = [...state.tabs].reverse().filter((t) => isEmptyBill(t.bill) && t.id !== state.activeId)
  const drop = new Set(removable.slice(0, state.tabs.length - max).map((t) => t.id))
  const tabs = state.tabs.filter((t) => !drop.has(t.id))
  return { tabs, activeId: tabs.some((t) => t.id === state.activeId) ? state.activeId : tabs[0].id }
}

/** "Sarah" for a bill with a patient, else "Bill 2", as the Studio's tabs name their client. */
export function clinicTabLabel(tab) {
  const name = String(tab.bill?.patient?.name ?? '').trim()
  return name ? name.split(/\s+/)[0] : `Bill ${tab.number}`
}
