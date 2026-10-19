/**
 * Billing tabs: several bills open at once (one per client being served),
 * each its own cart, switched between without losing anything. How many a
 * login may hold is set by an admin (POS session → tabs.limit) — never by
 * the till — and the tabs are saved in the till's local store, so a restart
 * or a power cut brings every bill back.
 *
 * Lowering the allowance never throws a bill away: empty tabs beyond it are
 * closed, tabs with a bill on them stay until they are charged or cleared,
 * and no new tab opens until the till is back within its allowance.
 */
export const emptyCart = () => ({
  lines: [],
  customer: { name: '', phone: '', email: '' },
  staffUuid: '',
  coupon: null,
  notes: '',
  amountPaid: '',
  // The idempotency key of this bill's charge, kept with the bill so a retry
  // after a restart is still the same sale.
  saleKey: null,
})

const newTab = (number) => ({ id: `tab-${Date.now().toString(36)}-${number}-${Math.random().toString(36).slice(2, 7)}`, number, cart: emptyCart() })

/** A cart with nothing on it worth keeping. */
export function isEmptyCart(cart) {
  if (!cart) return true
  const c = cart.customer ?? {}
  return (cart.lines ?? []).length === 0 && !String(c.name ?? '').trim() && !String(c.phone ?? '').trim() && !cart.staffUuid && !String(cart.notes ?? '').trim()
}

export const initialTabs = () => {
  const tab = newTab(1)
  return { tabs: [tab], activeId: tab.id }
}

/**
 * Bills already charged — their charge key is in the outbox (sent, or
 * waiting to be) — are emptied on restore. A tab is saved a moment after it
 * changes; if the till stopped in that moment (a crash, a power cut) the
 * saved copy can still hold a bill that was charged, and it must never
 * come back as if it were open.
 */
export function dropCharged(state, chargedKeys) {
  const keys = new Set(chargedKeys)
  if (keys.size === 0) return state
  return { ...state, tabs: state.tabs.map((t) => (t.cart?.saleKey?.key && keys.has(t.cart.saleKey.key) ? { ...t, cart: emptyCart() } : t)) }
}

/** A saved state is used only if it is the shape this version writes. */
export function restoreTabs(saved, limit, chargedKeys = []) {
  if (!saved || !Array.isArray(saved.tabs) || saved.tabs.length === 0) return initialTabs()
  const tabs = saved.tabs
    .filter((t) => t && typeof t.id === 'string')
    .map((t, i) => ({ id: t.id, number: Number(t.number) || i + 1, cart: { ...emptyCart(), ...(t.cart ?? {}) } }))
  if (tabs.length === 0) return initialTabs()
  const activeId = tabs.some((t) => t.id === saved.activeId) ? saved.activeId : tabs[0].id
  return fitToLimit(dropCharged({ tabs, activeId }, chargedKeys), limit)
}

const nextNumber = (tabs) => {
  const used = new Set(tabs.map((t) => t.number))
  let n = 1
  while (used.has(n)) n += 1
  return n
}

export const canAddTab = (state, limit) => state.tabs.length < Math.max(1, limit)

export function addTab(state, limit) {
  if (!canAddTab(state, limit)) return state
  const tab = newTab(nextNumber(state.tabs))
  return { tabs: [...state.tabs, tab], activeId: tab.id }
}

export function selectTab(state, id) {
  return state.tabs.some((t) => t.id === id) ? { ...state, activeId: id } : state
}

/**
 * Closes a tab (the caller confirms first when it holds a bill). The last
 * tab is never closed — it is emptied instead.
 */
export function closeTab(state, id) {
  if (state.tabs.length <= 1) return { tabs: state.tabs.map((t) => (t.id === id ? { ...t, cart: emptyCart() } : t)), activeId: state.activeId }
  const index = state.tabs.findIndex((t) => t.id === id)
  if (index < 0) return state
  const tabs = state.tabs.filter((t) => t.id !== id)
  const activeId = state.activeId === id ? tabs[Math.max(0, index - 1)].id : state.activeId
  return { tabs, activeId }
}

export function updateCart(state, id, updater) {
  return {
    ...state,
    tabs: state.tabs.map((t) => (t.id === id ? { ...t, cart: typeof updater === 'function' ? updater(t.cart) : { ...t.cart, ...updater } } : t)),
  }
}

/** After a charge: the bill is done — the tab is emptied (and closed if the till is over its allowance). */
export function finishBill(state, id, limit) {
  return fitToLimit(updateCart(state, id, emptyCart()), limit)
}

/**
 * Within the allowance? If not, close EMPTY tabs (newest first, keeping the
 * active one if it can) — never a tab with a bill on it.
 */
export function fitToLimit(state, limit) {
  const max = Math.max(1, limit)
  let tabs = state.tabs
  if (tabs.length > max) {
    const removable = [...tabs].reverse().filter((t) => isEmptyCart(t.cart))
    // Prefer keeping the active tab.
    removable.sort((a, b) => (a.id === state.activeId) - (b.id === state.activeId))
    const drop = new Set(removable.slice(0, tabs.length - max).map((t) => t.id))
    if (drop.size === tabs.length) drop.delete(tabs[0].id)
    tabs = tabs.filter((t) => !drop.has(t.id))
  }
  const activeId = tabs.some((t) => t.id === state.activeId) ? state.activeId : tabs[0].id
  return { tabs, activeId }
}

export const overLimit = (state, limit) => state.tabs.length > Math.max(1, limit)

export function tabLabel(tab) {
  const name = String(tab.cart?.customer?.name ?? '').trim()
  return name ? name.split(/\s+/)[0] : `Bill ${tab.number}`
}
