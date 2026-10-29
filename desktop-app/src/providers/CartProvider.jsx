import { useCallback, useEffect, useMemo } from 'react'
import { CartContext } from './CartContext'
import { useCatalog } from './CatalogContext'
import { useTabs } from './TabsContext'
import { billSubtotal, checkoutSale, clampQuantity, couponBillKey, isCurrentQuote, isProductLine, lineQuantity, maxQuantityOf, servicesSubtotal } from '../lib/sale'
import { emptyCart } from '../lib/tabs'

let lineSeq = 0

/** A bill line for a menu item, at its menu price: one of it to start. */
const lineFor = (service) => {
  const price = Number(service.effective_price ?? service.price ?? 0)
  return {
    id: `${service.uuid}-${Date.now()}-${(lineSeq += 1)}`,
    serviceUuid: service.uuid,
    label: service.name,
    category: service.category,
    unitPrice: price,
    catalogPrice: price,
    priceEditable: service.pos_price_editable === true,
    quantity: 1,
  }
}

/** A bill line for a product: its price per unit and how many (one to start). */
const productLineFor = (product) => {
  const price = Number(product.price ?? 0)
  return {
    id: `${product.uuid}-${Date.now()}-${(lineSeq += 1)}`,
    productUuid: product.uuid,
    label: product.name,
    unitPrice: price,
    catalogPrice: price,
    quantity: 1,
  }
}

/**
 * The bill on the active billing tab. Totals are only an estimate for the
 * screen — the server recomputes every figure (it never trusts client
 * totals) and the printed receipt is rendered from the server's invoice.
 *
 * A bill holds menu items only: services and deals and products — one line
 * each, with a quantity (the same service twice is one line of two), at the
 * menu price / the branch's price. A line's price can be changed only when its item is in the
 * open-price category (`pos_price_editable` from the menu); every other
 * price is the menu's. A coupon discounts the services, never the products. `coupon` is the server's quote for the
 * code applied ({ code, name, discount, discountType, discountValue }), or
 * null — a coupon an admin created is the only discount a bill can have.
 *
 * Every change is written to the tab (TabsProvider saves it), so switching
 * tabs or restarting the till never loses a bill.
 */
export function CartProvider({ children }) {
  const { active, update, finish } = useTabs()
  const { products } = useCatalog()
  const tabId = active.id
  const cart = active.cart
  const { lines, customer, staffUuid, coupon, notes, amountPaid } = cart

  const set = useCallback((patch) => update(tabId, (c) => ({ ...c, ...(typeof patch === 'function' ? patch(c) : patch) })), [update, tabId])

  const setCustomer = useCallback((value) => set((c) => ({ customer: typeof value === 'function' ? value(c.customer) : value })), [set])
  const setStaffUuid = useCallback((value) => set({ staffUuid: value }), [set])
  const setCoupon = useCallback((value) => set({ coupon: value }), [set])
  const setNotes = useCallback((value) => set({ notes: value }), [set])
  const setAmountPaid = useCallback((value) => set({ amountPaid: value }), [set])

  /**
   * Tap a service or deal: it joins the bill, or — when it is already there —
   * one more of it is added (a second manicure for the same client, or a
   * second person's). Each tap is one more, like a product.
   */
  const addService = useCallback(
    (service) =>
      set((c) => {
        const existing = c.lines.find((line) => line.serviceUuid === service.uuid)
        if (!existing) return { lines: [...c.lines, lineFor(service)] }
        return { lines: c.lines.map((line) => (line.id === existing.id ? { ...line, quantity: clampQuantity(lineQuantity(line) + 1, maxQuantityOf(line)) } : line)) }
      }),
    [set],
  )

  /** One fewer of a service or deal; the last one takes the line off the bill. */
  const removeOneService = useCallback(
    (service) =>
      set((c) => {
        const existing = c.lines.find((line) => line.serviceUuid === service.uuid)
        if (!existing) return {}
        if (lineQuantity(existing) <= 1) return { lines: c.lines.filter((line) => line.id !== existing.id) }
        return { lines: c.lines.map((line) => (line.id === existing.id ? { ...line, quantity: lineQuantity(line) - 1 } : line)) }
      }),
    [set],
  )

  /** Tap a product: it joins the bill, or its quantity goes up by one when it is already there. */
  const addProduct = useCallback(
    (product, quantity = 1) =>
      set((c) => {
        const existing = c.lines.find((line) => line.productUuid === product.uuid)
        if (!existing) return { lines: [...c.lines, { ...productLineFor(product), quantity: clampQuantity(quantity) }] }
        return { lines: c.lines.map((line) => (line.id === existing.id ? { ...line, quantity: clampQuantity(Number(line.quantity) + quantity) } : line)) }
      }),
    [set],
  )

  /** Set a line's quantity (the raw text is kept while typing; whole units are enforced when charging). */
  const setLineQuantity = useCallback((id, quantity) => set((c) => ({ lines: c.lines.map((line) => (line.id === id ? { ...line, quantity } : line)) })), [set])

  const removeLine = useCallback((id) => set((c) => ({ lines: c.lines.filter((line) => line.id !== id) })), [set])

  /** Only an open-price line takes a price; the raw text is kept so a half-typed price isn't lost. */
  const setLinePrice = useCallback((id, price) => set((c) => ({ lines: c.lines.map((line) => (line.id === id && line.priceEditable ? { ...line, unitPrice: price } : line)) })), [set])

  const clear = useCallback(() => update(tabId, emptyCart()), [update, tabId])

  // A product repriced in the admin: once the till has the new menu, a product
  // already on the bill is charged the new price (the server refuses a sale
  // that still carries the old one).
  useEffect(() => {
    const current = new Map(products.map((p) => [p.uuid, Number(p.price)]))
    const outdated = lines.some((line) => isProductLine(line) && current.has(line.productUuid) && current.get(line.productUuid) !== Number(line.catalogPrice))
    if (outdated) set((c) => ({ lines: c.lines.map((line) => (isProductLine(line) && current.has(line.productUuid) ? { ...line, unitPrice: current.get(line.productUuid), catalogPrice: current.get(line.productUuid) } : line)) }))
  }, [products, lines, set])

  const subtotal = billSubtotal(lines)
  // What a coupon can discount: the services and deals on the bill.
  const serviceSubtotal = servicesSubtotal(lines)
  // The bill a coupon quote must be for. An out-of-date quote (the bill has
  // changed since) takes nothing off — and blocks Charge — until re-checked.
  const billKey = couponBillKey(checkoutSale({ lines, customer, staffUuid }))
  const couponPending = Boolean(coupon) && !isCurrentQuote(coupon, billKey)
  const discountAmount = coupon && !couponPending ? Math.min(serviceSubtotal, coupon.discount) : 0
  const total = Math.max(0, subtotal - discountAmount)
  // Part payment: what the client pays now ('' = the whole bill).
  const paidNow = amountPaid === '' || amountPaid === null || amountPaid === undefined ? total : Math.min(total, Math.max(0, Number(amountPaid) || 0))

  /**
   * The POST /pos/checkout payload for this bill, and its key. Same bill
   * charged again (the reply was lost, or after a restart) = same key = same
   * invoice; the key lives on the tab. The payment (method, reference) is
   * deliberately not part of what the key follows.
   */
  const toCheckoutPayload = useCallback(
    (payment) => {
      const sale = checkoutSale({ lines, customer, staffUuid, notes, couponCode: coupon?.code })
      const fingerprint = JSON.stringify(sale)
      let key = cart.saleKey?.fingerprint === fingerprint ? cart.saleKey.key : null
      if (!key) {
        key = globalThis.crypto.randomUUID()
        set({ saleKey: { fingerprint, key } })
      }

      return {
        ...sale,
        payment_method: payment.method,
        payment_reference: payment.reference || undefined,
        amount_paid: paidNow < total ? paidNow : undefined,
        idempotency_key: key,
      }
    },
    [lines, customer, staffUuid, notes, coupon, cart.saleKey, set, paidNow, total],
  )

  /** The server refused this charge outright: a corrected retry is a new sale. */
  const renewSaleKey = useCallback((id = tabId) => update(id, (c) => ({ ...c, saleKey: null })), [update, tabId])

  const value = useMemo(
    () => ({
      tabId,
      lines,
      customer,
      setCustomer,
      staffUuid,
      setStaffUuid,
      coupon,
      setCoupon,
      couponBillKey: billKey,
      couponPending,
      notes,
      setNotes,
      amountPaid,
      setAmountPaid,
      paidNow,
      addService,
      addProduct,
      setLineQuantity,
      removeOneService,
      removeLine,
      setLinePrice,
      clear,
      // A charged bill: its tab is emptied (or closed when over the allowance).
      finish,
      renewSaleKey,
      subtotal,
      serviceSubtotal,
      discountAmount,
      total,
      toCheckoutPayload,
    }),
    [tabId, lines, customer, setCustomer, staffUuid, setStaffUuid, coupon, setCoupon, billKey, couponPending, notes, setNotes, amountPaid, setAmountPaid, paidNow, addService, addProduct, setLineQuantity, removeOneService, removeLine, setLinePrice, clear, finish, renewSaleKey, subtotal, serviceSubtotal, discountAmount, total, toCheckoutPayload],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}
