import { Banknote, CreditCard, Landmark, Percent, Smartphone } from 'lucide-react'
import { formatMoney } from '../../lib/format'
import { Segmented } from '../ui/Feedback'

const METHOD_ICONS = { cash: Banknote, card: CreditCard, bank_transfer: Landmark, online: Smartphone }
// Short labels so all four methods fit on one row of the bill panel.
const SHORT_LABELS = { bank_transfer: 'Bank', online: 'Online' }
const QUICK_PERCENTS = [10, 20, 50]

/** Bill discount: a percentage (e.g. the anniversary "flat 50% off") or a flat amount. */
export function DiscountControl({ discount, onChange, currency }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Discount</span>
        <div className="flex gap-1.5">
          {QUICK_PERCENTS.map((pct) => (
            <button
              key={pct}
              type="button"
              onClick={() => onChange({ mode: 'percent', value: discount.mode === 'percent' && Number(discount.value) === pct ? '' : String(pct) })}
              className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                discount.mode === 'percent' && Number(discount.value) === pct ? 'bg-primary text-white' : 'bg-neutral-100 text-neutral-600 hover:bg-primary-tint'
              }`}
            >
              {pct}%
            </button>
          ))}
        </div>
      </div>
      <div className="flex gap-2">
        <div className="w-44 shrink-0">
          <Segmented
            options={[
              { value: 'percent', label: 'Percent', icon: Percent },
              { value: 'amount', label: currency },
            ]}
            value={discount.mode}
            onChange={(mode) => onChange({ mode, value: '' })}
          />
        </div>
        <input
          type="number"
          min="0"
          inputMode="decimal"
          value={discount.value}
          onChange={(e) => onChange({ ...discount, value: e.target.value })}
          placeholder={discount.mode === 'percent' ? '0 %' : '0'}
          className="h-11 min-w-0 flex-1 rounded-xl border border-neutral-200 px-3.5 text-right text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          aria-label="Discount value"
        />
      </div>
    </div>
  )
}

/**
 * Payment method + (for cash) the amount handed over, so the till can show
 * the change; (for card/transfer/online) an optional transaction reference.
 */
export function PaymentControl({ methods, payment, onChange, total, currency }) {
  const options = (methods.length ? methods : [{ value: 'cash', label: 'Cash' }]).map((m) => ({
    value: m.value,
    label: SHORT_LABELS[m.value] ?? m.label,
    icon: METHOD_ICONS[m.value],
  }))
  const tendered = Number(payment.tendered) || 0
  const roundUps = [...new Set([total, Math.ceil(total / 500) * 500, Math.ceil(total / 1000) * 1000, Math.ceil(total / 5000) * 5000])]
    .filter((amount) => amount >= total && amount > 0)
    .slice(0, 4)

  return (
    <div className="space-y-3">
      <div>
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-neutral-500">Payment method</span>
        <Segmented options={options} value={payment.method} onChange={(method) => onChange({ ...payment, method, reference: '' })} size="lg" />
      </div>

      {payment.method === 'cash' ? (
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Cash received</span>
            {tendered > 0 && tendered >= total && (
              <span className="text-sm font-bold text-success">Change {formatMoney(tendered - total, currency)}</span>
            )}
            {tendered > 0 && tendered < total && <span className="text-sm font-semibold text-error">Short by {formatMoney(total - tendered, currency)}</span>}
          </div>
          <div className="flex gap-2">
            <input
              type="number"
              min="0"
              inputMode="decimal"
              value={payment.tendered}
              onChange={(e) => onChange({ ...payment, tendered: e.target.value })}
              placeholder="Optional"
              className="h-11 w-32 shrink-0 rounded-xl border border-neutral-200 px-3.5 text-right text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              aria-label="Cash received"
            />
            <div className="flex flex-1 flex-wrap gap-1.5">
              {roundUps.map((amount) => (
                <button
                  key={amount}
                  type="button"
                  onClick={() => onChange({ ...payment, tendered: String(amount) })}
                  className="h-11 flex-1 rounded-xl bg-neutral-100 px-2 text-xs font-semibold text-neutral-700 hover:bg-primary-tint hover:text-primary-text"
                >
                  {formatMoney(amount, currency)}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <input
          value={payment.reference}
          onChange={(e) => onChange({ ...payment, reference: e.target.value })}
          placeholder="Transaction / approval reference (optional)"
          className="h-11 w-full rounded-xl border border-neutral-200 px-3.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          aria-label="Payment reference"
        />
      )}
    </div>
  )
}
