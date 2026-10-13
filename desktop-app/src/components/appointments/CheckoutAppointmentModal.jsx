import { useEffect, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { posApi } from '../../api/posApi'
import { apiErrorMessage } from '../../api/client'
import { useSession } from '../../providers/SessionContext'
import { formatMoney, formatTime } from '../../lib/format'
import { createSaleKeys } from '../../lib/saleKey'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Feedback'
import { DiscountControl, PaymentControl } from '../sale/PaymentControls'

/**
 * Take payment for a booked appointment: its service (price adjustable),
 * optional extras (e.g. nail art add-on), a discount, and the payment —
 * one call to /pos/appointments/{uuid}/checkout completes it and issues the
 * invoice linked to the appointment.
 */
export function CheckoutAppointmentModal({ appointment, onClose, onCheckedOut }) {
  const { settings, paymentMethods } = useSession()
  const currency = settings?.currency ?? 'PKR'
  const [price, setPrice] = useState('')
  const [extras, setExtras] = useState([])
  const [extra, setExtra] = useState({ label: '', price: '' })
  const [discount, setDiscount] = useState({ mode: 'percent', value: '' })
  const [payment, setPayment] = useState({ method: 'cash', tendered: '', reference: '' })
  const [error, setError] = useState(null)
  const [isSaving, setIsSaving] = useState(false)
  const [saleKeys] = useState(createSaleKeys)

  useEffect(() => {
    if (appointment) {
      saleKeys.reset()
      setPrice(String(appointment.price ?? 0))
      setExtras([])
      setExtra({ label: '', price: '' })
      setDiscount({ mode: 'percent', value: '' })
      setPayment({ method: 'cash', tendered: '', reference: '' })
      setError(null)
    }
  }, [appointment, saleKeys])

  if (!appointment) return null

  const subtotal = (Number(price) || 0) + extras.reduce((sum, e) => sum + e.price, 0)
  const discountValue = Number(discount.value) || 0
  const discountAmount = Math.min(subtotal, discount.mode === 'percent' ? (subtotal * Math.min(discountValue, 100)) / 100 : discountValue)
  const total = Math.max(0, subtotal - discountAmount)

  const addExtra = () => {
    if (!extra.label.trim() || extra.price === '') return
    setExtras((list) => [...list, { label: extra.label.trim(), price: Number(extra.price) }])
    setExtra({ label: '', price: '' })
  }

  const submit = async () => {
    setError(null)
    const tendered = Number(payment.tendered) || 0
    if (payment.method === 'cash' && tendered > 0 && tendered < total) return setError('The cash received is less than the total.')

    setIsSaving(true)
    try {
      const bill = {
        price: Number(price) !== Number(appointment.price) ? Number(price) : undefined,
        custom_items: extras.length ? extras.map((e) => ({ description: e.label, unit_price: e.price })) : undefined,
        discount_percent: discount.mode === 'percent' && discountValue > 0 ? Math.min(discountValue, 100) : undefined,
        discount_amount: discount.mode === 'amount' && discountValue > 0 ? discountValue : undefined,
      }
      const result = await posApi.checkoutAppointment(appointment.uuid, {
        ...bill,
        payment_method: payment.method,
        payment_reference: payment.reference || undefined,
        // Same bill charged again (the reply was lost) = same key = same invoice.
        idempotency_key: saleKeys.for({ appointment: appointment.uuid, ...bill }),
      })
      onCheckedOut(result.invoice, payment.method === 'cash' && tendered > 0 ? tendered : null)
    } catch (err) {
      setError(apiErrorMessage(err, 'Checkout failed.'))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Check out appointment"
      width="max-w-xl"
      footer={
        <div className="flex items-center justify-between">
          <span className="text-sm text-neutral-500">
            Total <strong className="ml-1 text-xl text-neutral-900">{formatMoney(total, currency)}</strong>
          </span>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={submit} isLoading={isSaving} disabled={total <= 0}>
              Charge {formatMoney(total, currency)}
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        <div className="rounded-xl bg-primary-tint/60 px-4 py-3 text-sm">
          <p className="font-semibold">{appointment.customer?.name}</p>
          <p className="text-neutral-600">
            {formatTime(appointment.scheduled_at)} · {appointment.staff?.name ?? 'No nail tech assigned'} · {appointment.reference}
          </p>
        </div>

        <div className="divide-y divide-neutral-100 rounded-xl border border-neutral-200">
          <div className="flex items-center gap-3 px-3 py-2.5">
            <span className="flex-1 text-sm font-medium">{appointment.service?.name}</span>
            <input
              type="number"
              min="0"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="h-9 w-28 rounded-lg border border-neutral-200 px-2 text-right text-sm focus:border-primary focus:outline-none"
              aria-label="Service price"
            />
          </div>
          {extras.map((e, i) => (
            <div key={`${e.label}-${i}`} className="flex items-center gap-3 px-3 py-2.5 text-sm">
              <span className="flex-1">{e.label}</span>
              <span className="font-medium">{formatMoney(e.price, currency)}</span>
              <button type="button" onClick={() => setExtras((list) => list.filter((_, j) => j !== i))} className="rounded p-1 text-neutral-400 hover:text-error" aria-label={`Remove ${e.label}`}>
                <X size={15} />
              </button>
            </div>
          ))}
        </div>

        <div className="flex gap-2">
          <input
            value={extra.label}
            onChange={(e) => setExtra((x) => ({ ...x, label: e.target.value }))}
            placeholder="Add an extra (e.g. nail art add-on)"
            className="h-10 min-w-0 flex-1 rounded-xl border border-dashed border-neutral-300 px-3 text-sm focus:border-primary focus:outline-none"
          />
          <input
            type="number"
            min="0"
            value={extra.price}
            onChange={(e) => setExtra((x) => ({ ...x, price: e.target.value }))}
            placeholder="Price"
            className="h-10 w-24 rounded-xl border border-dashed border-neutral-300 px-3 text-right text-sm focus:border-primary focus:outline-none"
          />
          <button type="button" onClick={addExtra} className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-tint text-primary-text hover:bg-primary-soft" aria-label="Add extra">
            <Plus size={18} />
          </button>
        </div>

        <DiscountControl discount={discount} onChange={setDiscount} currency={currency} />
        <PaymentControl methods={paymentMethods} payment={payment} onChange={setPayment} total={total} currency={currency} />

        {error && <p className="rounded-xl bg-error-tint px-3 py-2.5 text-sm text-error">{error}</p>}
      </div>
    </Modal>
  )
}
