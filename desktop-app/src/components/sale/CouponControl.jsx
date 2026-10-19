import { useEffect, useState } from 'react'
import { Loader2, TicketPercent, X } from 'lucide-react'
import { apiErrorMessage } from '../../api/client'
import { createLatestRequest } from '../../lib/latestRequest'
import { formatMoney } from '../../lib/format'

/**
 * A coupon on the bill. The server checks the code against this exact bill
 * (`check(code, { signal })` → POST /pos/coupons/check) and says what it
 * takes off; nothing is used up until the sale goes through. Each quote
 * records the bill it was for (`billKey`, see couponBillKey()). Whenever the
 * applied coupon's quote isn't for the bill as it is now — the bill changed,
 * or this control was off screen while it did — it is checked again, and
 * dropped with the reason if it no longer applies.
 */
export function CouponControl({ coupon, onApply, onRemove, check, billKey, currency }) {
  const [code, setCode] = useState('')
  const [state, setState] = useState({ status: 'idle', message: null })
  const [request] = useState(createLatestRequest)

  /** Asks the server about `value`; `requote` = an applied coupon re-checked because the bill changed. */
  const quote = (value, requote) => {
    const quotedFor = billKey
    return request.run(
      ({ signal }) => check(value, { signal }),
      (result) => {
        if (result.valid) {
          onApply({
            code: result.coupon.code,
            name: result.coupon.name,
            discountType: result.coupon.discount_type,
            discountValue: result.coupon.discount_value,
            discount: Number(result.discount_amount) || 0,
            billKey: quotedFor,
          })
          setCode('')
          setState({ status: 'idle', message: null })
        } else {
          if (requote) onRemove()
          setState({ status: 'invalid', message: requote ? `Coupon ${value} removed: ${result.reason}` : result.reason })
        }
      },
      (error) => setState({ status: 'invalid', message: apiErrorMessage(error, "Couldn't check the coupon.") }),
    )
  }

  // The applied coupon was quoted for a different bill: re-quote it.
  const staleCode = coupon && coupon.billKey !== billKey ? coupon.code : null
  useEffect(() => {
    if (staleCode) quote(staleCode, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [staleCode, billKey])

  useEffect(() => () => request.cancel(), [request])

  const apply = () => {
    const value = code.trim()
    if (!value) return
    setState({ status: 'checking', message: null })
    quote(value, false)
  }

  if (coupon) {
    const kind = coupon.discountType === 'percentage' ? `${coupon.discountValue}% off` : `${formatMoney(coupon.discountValue, currency)} off`
    return (
      <div>
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-neutral-500">Coupon</span>
        <div className="flex items-center gap-3 rounded-xl border border-primary/40 bg-primary-tint/50 px-3.5 py-2.5">
          <TicketPercent size={18} className="shrink-0 text-primary" />
          <div className="min-w-0 flex-1 text-sm">
            <p className="font-semibold">
              {coupon.code}
              {coupon.name ? <span className="font-normal text-neutral-600"> · {coupon.name}</span> : null}
            </p>
            <p className="text-xs text-neutral-600">
              {staleCode ? 'Checking against the bill…' : `${kind} · − ${formatMoney(coupon.discount, currency)}`}
            </p>
          </div>
          <button type="button" onClick={onRemove} className="rounded-lg p-1.5 text-neutral-500 hover:bg-white hover:text-error" aria-label={`Remove coupon ${coupon.code}`}>
            <X size={16} />
          </button>
        </div>
        {state.message && <p className="mt-1 text-xs text-error">{state.message}</p>}
      </div>
    )
  }

  return (
    <div>
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-neutral-500">Coupon</span>
      <div className="flex gap-2">
        <input
          value={code}
          onChange={(e) => {
            setCode(e.target.value.toUpperCase())
            if (state.status === 'invalid') setState({ status: 'idle', message: null })
          }}
          onKeyDown={(e) => e.key === 'Enter' && apply()}
          placeholder="Coupon code"
          maxLength={50}
          className={`h-11 min-w-0 flex-1 rounded-xl border px-3.5 text-sm uppercase tracking-wide focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 ${
            state.status === 'invalid' ? 'border-error' : 'border-neutral-200'
          }`}
          aria-label="Coupon code"
        />
        <button
          type="button"
          onClick={apply}
          disabled={!code.trim() || state.status === 'checking'}
          className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-primary-tint px-4 text-sm font-semibold text-primary-text hover:bg-primary-soft disabled:opacity-40"
        >
          {state.status === 'checking' ? <Loader2 size={16} className="animate-spin" /> : null}
          Apply
        </button>
      </div>
      {state.message && <p className="mt-1 text-xs text-error">{state.message}</p>}
    </div>
  )
}
