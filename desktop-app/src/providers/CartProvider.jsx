import { useCallback, useMemo, useState } from 'react'
import { CartContext } from './CartContext'
import { createSaleKeys } from '../lib/saleKey'

let customSeq = 0

const emptyCustomer = { name: '', phone: '', email: '' }

/**
 * Cart state for the current sale. Totals are only an estimate for the
 * screen — the server recomputes every figure (it never trusts client
 * totals) and the printed receipt is rendered from the server's invoice.
 */
export function CartProvider({ children }) {
  const [lines, setLines] = useState([])
  const [customer, setCustomer] = useState(emptyCustomer)
  const [staffUuid, setStaffUuid] = useState('')
  const [discount, setDiscount] = useState({ mode: 'percent', value: '' })
  const [notes, setNotes] = useState('')
  const [saleKeys] = useState(createSaleKeys)

  const addService = useCallback((service) => {
    setLines((current) => [
      ...current,
      {
        id: `${service.uuid}-${Date.now()}-${(customSeq += 1)}`,
        serviceUuid: service.uuid,
        label: service.name,
        category: service.category,
        unitPrice: Number(service.effective_price ?? service.price ?? 0),
        catalogPrice: Number(service.effective_price ?? service.price ?? 0),
        custom: false,
      },
    ])
  }, [])

  /** Toggle semantics for the menu grid: tap once to add, again to remove. */
  const toggleService = useCallback(
    (service) => {
      setLines((current) => {
        const existing = current.find((line) => line.serviceUuid === service.uuid)
        if (existing) return current.filter((line) => line.id !== existing.id)
        return [
          ...current,
          {
            id: `${service.uuid}-${Date.now()}-${(customSeq += 1)}`,
            serviceUuid: service.uuid,
            label: service.name,
            category: service.category,
            unitPrice: Number(service.effective_price ?? service.price ?? 0),
            catalogPrice: Number(service.effective_price ?? service.price ?? 0),
            custom: false,
          },
        ]
      })
    },
    [],
  )

  const addCustom = useCallback((label, price) => {
    setLines((current) => [
      ...current,
      { id: `custom-${Date.now()}-${(customSeq += 1)}`, serviceUuid: null, label, unitPrice: Number(price), catalogPrice: null, custom: true },
    ])
  }, [])

  const removeLine = useCallback((id) => setLines((current) => current.filter((line) => line.id !== id)), [])

  const setLinePrice = useCallback(
    (id, price) => setLines((current) => current.map((line) => (line.id === id ? { ...line, unitPrice: price === '' ? 0 : Number(price) } : line))),
    [],
  )

  const clear = useCallback(() => {
    setLines([])
    setCustomer(emptyCustomer)
    setStaffUuid('')
    setDiscount({ mode: 'percent', value: '' })
    setNotes('')
    saleKeys.reset()
  }, [saleKeys])

  const subtotal = lines.reduce((sum, line) => sum + (Number(line.unitPrice) || 0), 0)
  const discountValue = Number(discount.value) || 0
  const discountAmount = Math.min(
    subtotal,
    Math.max(0, discount.mode === 'percent' ? (subtotal * Math.min(discountValue, 100)) / 100 : discountValue),
  )
  const total = Math.max(0, subtotal - discountAmount)

  /** The POST /pos/checkout payload for the current cart. */
  const toCheckoutPayload = useCallback(
    (payment) => {
      const serviceLines = lines.filter((line) => !line.custom)
      const customLines = lines.filter((line) => line.custom)
      const hasOverride = serviceLines.some((line) => line.unitPrice !== line.catalogPrice)

      const sale = {
        name: customer.name.trim() || undefined,
        phone: customer.phone.trim() || undefined,
        email: customer.email.trim() || undefined,
        staff_uuid: staffUuid || undefined,
        notes: notes.trim() || undefined,
        service_uuids: serviceLines.map((line) => line.serviceUuid),
        service_prices: hasOverride ? serviceLines.map((line) => (line.unitPrice !== line.catalogPrice ? line.unitPrice : null)) : undefined,
        custom_items: customLines.length ? customLines.map((line) => ({ description: line.label, unit_price: line.unitPrice })) : undefined,
        discount_percent: discount.mode === 'percent' && discountValue > 0 ? Math.min(discountValue, 100) : undefined,
        discount_amount: discount.mode === 'amount' && discountValue > 0 ? discountValue : undefined,
      }

      return {
        ...sale,
        payment_method: payment.method,
        payment_reference: payment.reference || undefined,
        // Same bill charged again (the reply was lost) = same key = same invoice.
        idempotency_key: saleKeys.for(sale),
      }
    },
    [lines, customer, staffUuid, notes, discount, discountValue, saleKeys],
  )

  const value = useMemo(
    () => ({
      lines,
      customer,
      setCustomer,
      staffUuid,
      setStaffUuid,
      discount,
      setDiscount,
      notes,
      setNotes,
      addService,
      toggleService,
      addCustom,
      removeLine,
      setLinePrice,
      clear,
      subtotal,
      discountAmount,
      total,
      toCheckoutPayload,
    }),
    [lines, customer, staffUuid, discount, notes, addService, toggleService, addCustom, removeLine, setLinePrice, clear, subtotal, discountAmount, total, toCheckoutPayload],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}
