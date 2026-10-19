import { useEffect, useMemo, useState } from 'react'
import { Lock } from 'lucide-react'
import { posApi } from '../../api/posApi'
import { apiErrorMessage } from '../../api/client'
import { useCatalog } from '../../providers/CatalogContext'
import { useSession } from '../../providers/SessionContext'
import { useRegister } from '../../providers/RegisterContext'
import { useSync } from '../../providers/SyncContext'
import { formatMoney, formatTime } from '../../lib/format'
import { isCurrentQuote, priceProblem } from '../../lib/sale'
import { createSaleKeys } from '../../lib/saleKey'
import { Button } from '../ui/Button'
import { SelectField } from '../ui/Field'
import { Modal } from '../ui/Feedback'
import { CouponControl } from '../sale/CouponControl'
import { PaymentControl } from '../sale/PaymentControls'

/**
 * Take payment for a booked appointment: its service (at the price it was
 * booked at — changeable only for an open-price item), who served the
 * client (required; defaults to whoever it was booked with), a coupon or
 * discount, and the payment — one call to /pos/appointments/{uuid}/checkout
 * completes it and issues the invoice linked to the appointment, with the
 * money in this counter's open session. It needs the server (appointments
 * live there), so it is not available offline.
 */
export function CheckoutAppointmentModal({ appointment, onClose, onCheckedOut }) {
  const { settings, paymentMethods } = useSession()
  const { services, deals, staff } = useCatalog()
  const register = useRegister()
  const { connection } = useSync()
  const currency = settings?.currency ?? 'PKR'
  const [price, setPrice] = useState('')
  const [staffUuid, setStaffUuid] = useState('')
  const [coupon, setCoupon] = useState(null)
  const [payment, setPayment] = useState({ method: 'cash', tendered: '', reference: '' })
  const [error, setError] = useState(null)
  const [attempted, setAttempted] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [saleKeys] = useState(createSaleKeys)

  // Open-price or not is the menu's say (the server checks it again).
  const priceEditable = useMemo(
    () => [...services, ...deals].find((item) => item.uuid === appointment?.service?.uuid)?.pos_price_editable === true,
    [services, deals, appointment],
  )

  useEffect(() => {
    if (appointment) {
      saleKeys.reset()
      setPrice(String(appointment.price ?? 0))
      setStaffUuid(appointment.staff?.uuid ?? '')
      setCoupon(null)
      setPayment({ method: 'cash', tendered: '', reference: '' })
      setError(null)
      setAttempted(false)
    }
  }, [appointment, saleKeys])

  if (!appointment) return null

  // The booked stylist may have left the active team; they can still be credited.
  const staffOptions = staff.map((member) => ({ value: member.uuid, label: member.designation ? `${member.name} — ${member.designation}` : member.name }))
  if (appointment.staff && !staffOptions.some((option) => option.value === appointment.staff.uuid)) {
    staffOptions.unshift({ value: appointment.staff.uuid, label: `${appointment.staff.name} (booked)` })
  }

  const priceChanged = priceEditable && Number(price) !== Number(appointment.price)
  const subtotal = priceEditable ? Number(price) || 0 : Number(appointment.price) || 0
  // The bill a coupon quote must be for: this appointment at this price.
  const billKey = `${appointment.uuid}:${priceChanged ? Number(price) : ''}`
  const couponPending = Boolean(coupon) && !isCurrentQuote(coupon, billKey)
  const discountAmount = coupon && !couponPending ? Math.min(subtotal, coupon.discount) : 0
  const total = Math.max(0, subtotal - discountAmount)
  const priceError = priceEditable ? priceProblem(price) : null
  const staffError = staffUuid ? null : 'Choose who served the client.'

  const submit = async () => {
    if (isSaving) return
    setError(null)
    setAttempted(true)
    if (staffError || priceError) return setError(staffError ?? priceError)
    if (couponPending) return setError('The coupon is being checked against this bill — try again in a moment.')
    const tendered = Number(payment.tendered) || 0
    if (payment.method === 'cash' && tendered > 0 && tendered < total) return setError('The cash received is less than the total.')
    if (connection === 'offline') return setError('No connection — an appointment can only be checked out online. Ring it up on Services to take it offline.')
    if (register.needsDayOpen) return setError('Open the counter (Counter → Day Open) before taking money.')
    if (register.available && !register.session?.server_uuid) return setError("The counter's Day Open hasn't reached the server yet — wait a moment for the till to sync.")

    setIsSaving(true)
    try {
      const bill = {
        price: priceChanged ? Number(price) : undefined,
        staff_uuid: staffUuid,
        coupon_code: coupon?.code,
      }
      const result = await posApi.checkoutAppointment(appointment.uuid, {
        ...bill,
        payment_method: payment.method,
        payment_reference: payment.reference || undefined,
        // Same bill charged again (the reply was lost) = same key = same invoice.
        idempotency_key: saleKeys.for({ appointment: appointment.uuid, ...bill }),
        cash_session_uuid: register.session?.server_uuid ?? undefined,
      })
      // Taken straight on the server: the drawer's figures come from there.
      register.refresh()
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
          <p className="font-semibold">
            {appointment.customer?.name}
            {appointment.customer?.phone ? <span className="font-normal text-neutral-600"> · {appointment.customer.phone}</span> : null}
          </p>
          <p className="text-neutral-600">
            {formatTime(appointment.scheduled_at)} · {appointment.reference}
          </p>
        </div>

        <SelectField
          label="Served by *"
          placeholder="Choose who served the client"
          options={staffOptions}
          value={staffUuid}
          onChange={(e) => setStaffUuid(e.target.value)}
          error={attempted ? staffError : null}
          required
        />

        <div className="rounded-xl border border-neutral-200">
          <div className="flex items-center gap-3 px-3 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">{appointment.service?.name}</p>
              {priceError && attempted && <p className="text-[11px] text-error">{priceError}</p>}
            </div>
            {priceEditable ? (
              <input
                type="number"
                min="0.01"
                step="any"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className={`h-9 w-28 rounded-lg border px-2 text-right text-sm focus:border-primary focus:outline-none ${priceError ? 'border-error' : 'border-neutral-200'}`}
                aria-label="Service price"
              />
            ) : (
              <span className="flex items-center gap-1 text-sm font-medium" title="Price as booked — fixed">
                <Lock size={11} className="text-neutral-400" aria-hidden="true" />
                {formatMoney(appointment.price, currency)}
              </span>
            )}
          </div>
        </div>

        <CouponControl
          coupon={coupon}
          onApply={setCoupon}
          onRemove={() => setCoupon(null)}
          check={(code, config) => posApi.checkCoupon({ code, appointment_uuid: appointment.uuid, price: priceChanged ? Number(price) : undefined }, config)}
          billKey={billKey}
          currency={currency}
        />
        <PaymentControl methods={paymentMethods} payment={payment} onChange={setPayment} total={total} currency={currency} />

        {error && <p className="rounded-xl bg-error-tint px-3 py-2.5 text-sm text-error">{error}</p>}
      </div>
    </Modal>
  )
}
