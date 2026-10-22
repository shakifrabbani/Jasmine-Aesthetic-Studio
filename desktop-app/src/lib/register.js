import { KIND } from './outbox.js'
import { clampQuantity, isProductLine, lineAmount } from './sale.js'

/**
 * Counter (cash register) arithmetic on the till. The server's figures are
 * the truth for everything it has acknowledged; transactions still waiting
 * in the outbox are added on top, so the drawer the cashier counts matches
 * what the till expects even while offline:
 *
 *   expected = opening + cash collected + cash in − cash refunded − cash out − petty-cash expenses
 */
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100

/** What a not-yet-acknowledged transaction does to the drawer. */
export function cashEffect(row) {
  const p = row.payload ?? {}
  switch (row.kind) {
    case KIND.checkout:
      return p.payment_method === 'cash' ? { collected: round2(row.meta?.cashAmount ?? p.amount_paid ?? row.meta?.total ?? 0) } : {}
    case KIND.collect:
      return (p.payment_method ?? 'cash') === 'cash' ? { collected: round2(p.amount) } : {}
    case KIND.movement:
      if (p.type === 'cash_in') return { cashIn: round2(p.amount) }
      if (p.type === 'cash_out') return { cashOut: round2(p.amount) }
      if (p.type === 'expense') return { expenses: round2(p.amount) }
      return {}
    default:
      return {}
  }
}

/**
 * The session's rows the server's figures don't include yet: anything still
 * pending, and anything acknowledged after the figures were fetched.
 */
export function unreflected(rows, sessionRef, figuresAt) {
  const since = figuresAt ? new Date(figuresAt).getTime() : null
  return rows.filter(
    (r) =>
      r.session_ref === sessionRef &&
      r.kind !== KIND.open &&
      r.kind !== KIND.close &&
      (r.status === 'pending' || (r.status === 'synced' && (since === null || new Date(r.synced_at).getTime() > since))),
  )
}

/**
 * The drawer right now: the server's figures (or, before it has any, just
 * the opening cash) plus what the till has taken since.
 */
export function drawerFigures(session, rows) {
  const base = session.figures ?? null
  // With no server figures yet, every row of the session counts (none is reflected).
  const extra = unreflected(rows, session.client_uuid, base ? session.figures_at : null)
  const add = { collected: 0, cashIn: 0, cashOut: 0, expenses: 0 }
  for (const row of extra) {
    const e = cashEffect(row)
    for (const k of Object.keys(add)) add[k] = round2(add[k] + (e[k] ?? 0))
  }

  const opening = round2(base?.opening_cash ?? session.opening_cash)
  const cashCollected = round2((base?.cash_collected ?? 0) + add.collected)
  const cashIn = round2((base?.cash_in ?? 0) + add.cashIn)
  const cashOut = round2((base?.cash_out ?? 0) + add.cashOut)
  const expenses = round2((base?.expenses ?? 0) + add.expenses)
  const cashRefunded = round2(base?.cash_refunded ?? 0)

  return {
    opening,
    cashCollected,
    cashIn,
    cashOut,
    expenses,
    cashRefunded,
    expected: round2(opening + cashCollected + cashIn - cashRefunded - cashOut - expenses),
    unsynced: rows.filter((r) => r.session_ref === session.client_uuid && r.status === 'pending').length,
  }
}

/** Every transaction this till took in the session — the list a Counter Close sends, so the server knows what to wait for. */
export function sessionTransactions(rows, sessionRef) {
  return rows.filter((r) => r.session_ref === sessionRef && [KIND.checkout, KIND.collect, KIND.movement].includes(r.kind) && ['pending', 'synced'].includes(r.status)).map((r) => r.client_uuid)
}

/** Counted − expected, and whether the cashier must say why. */
export function closingDifference(counted, expected) {
  const difference = round2(Number(counted) - Number(expected))
  return { difference, needsReason: Math.abs(difference) >= 0.01, kind: difference < 0 ? 'short' : difference > 0 ? 'over' : 'exact' }
}

/** Why an amount typed at the counter can't be used, or null. */
export function amountProblem(value, { allowZero = false } = {}) {
  if (value === '' || value === null || value === undefined) return 'Enter an amount.'
  const n = Number(value)
  if (!Number.isFinite(n)) return 'Enter the amount in numbers.'
  if (n < 0 || (!allowZero && n === 0)) return allowZero ? 'The amount cannot be negative.' : 'The amount must be more than zero.'
  if (n > 99999999.99) return 'That amount is too large.'
  return null
}

/**
 * The receipt for a sale rung up while offline — the bill as the till
 * charged it, clearly marked provisional until the server gives it its
 * number. Same layout and footer as every other receipt.
 */
export function provisionalInvoice({ lines, customer, staffName, discountAmount, subtotal, total, paid, recordedAt, paymentMethod = 'cash', reference }) {
  return {
    provisional: true,
    invoice_number: `OFFLINE-${String(reference ?? '').slice(0, 8).toUpperCase()}`,
    created_at: recordedAt,
    customer: { name: customer.name, phone: customer.phone },
    served_by: staffName ? { name: staffName } : null,
    items: lines.map((line) => ({ description: line.label, quantity: isProductLine(line) ? clampQuantity(line.quantity) : 1, unit_price: Number(line.unitPrice) || 0, amount: lineAmount(line) })),
    subtotal: round2(subtotal),
    discount_amount: round2(discountAmount),
    tax_amount: 0,
    total: round2(total),
    paid_amount: round2(paid),
    remaining_amount: round2(Math.max(0, total - paid)),
    payment_method: paymentMethod,
    coupon: null,
    is_voided: false,
  }
}

/** The till's record of a session the server sent (adopted, or confirmed). */
export function fromServerSession(server, previous = null) {
  return {
    client_uuid: previous?.client_uuid ?? server.uuid,
    server_uuid: server.uuid,
    status: server.status,
    opened_at: server.opened_at,
    opened_by: server.opened_by ?? previous?.opened_by ?? null,
    opening_cash: Number(server.opening_cash) || 0,
    counter_name: server.counter?.name ?? previous?.counter_name ?? null,
    figures: server.figures ?? null,
    figures_at: new Date().toISOString(),
  }
}

/**
 * The till's open session after asking the server about its counter.
 *
 * - the server has one open: it is the truth — confirmed if it is the till's
 *   own, adopted otherwise — unless the till's own Day Open hasn't reached
 *   the server yet (then the till's is kept; its sync settles it);
 * - the server has none: a session the server had confirmed was closed
 *   elsewhere (the admin panel) — the till drops it; one still on its way
 *   is kept.
 *
 * @returns {{session: object|null, closedElsewhere: boolean}}
 */
export function reconcileCounter(local, server) {
  const unsent = local && !local.server_uuid
  if (server && server.status === 'open') {
    if (unsent) return { session: local, closedElsewhere: false }
    return { session: fromServerSession(server, local?.server_uuid === server.uuid ? local : null), closedElsewhere: false }
  }
  if (unsent) return { session: local, closedElsewhere: false }
  return { session: null, closedElsewhere: Boolean(local) }
}
