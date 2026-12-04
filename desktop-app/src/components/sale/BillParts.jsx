import { Minus, Plus, Trash2, X } from 'lucide-react'
import { formatMoney } from '../../lib/format'
import { Button } from '../ui/Button'

/**
 * The pieces of the bill panel that the Studio sale and the Skin Clinic bill
 * share, so the two tabs of the till look and work the same: the section
 * labels, a line with its quantity, the part-payment switch, and the footer
 * with the totals and Charge. Each screen keeps its own rules (a coupon, a
 * patient, a prescription); only the layout lives here.
 */

/** The small capitals above each part of the bill (Client, Items, Payment method…). */
export function SectionLabel({ children, htmlFor }) {
  const Tag = htmlFor ? 'label' : 'span'
  return (
    <Tag htmlFor={htmlFor} className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-neutral-500">
      {children}
    </Tag>
  )
}

/** The bill panel itself: the same width and frame on both tabs. */
export function BillPanel({ children, inert }) {
  return (
    <aside className="flex h-full w-[440px] shrink-0 flex-col border-l border-neutral-200 bg-white max-[1199px]:w-[420px]" inert={inert}>
      {children}
    </aside>
  )
}

/** For a screen with one bill at a time: the bill's tab (as the Studio's bill tabs look) and how many lines it has. */
export function SingleBillHeader({ title = 'Bill', count = 0 }) {
  return (
    <div className="border-b border-neutral-100 px-3 pt-3">
      <div className="flex items-end gap-1">
        <span className="flex items-center gap-1.5 rounded-t-xl border border-b-0 border-neutral-200 bg-white py-2 pl-3 pr-3 text-sm font-semibold text-neutral-900">
          {title}
          {count > 0 && <span className="rounded-full bg-primary px-1.5 text-[11px] font-bold text-white">{count}</span>}
        </span>
      </div>
    </div>
  )
}

/** "Clear bill", top right of a bill that has something on it. */
export function ClearBillButton({ onClick, disabled }) {
  return (
    <div className="flex justify-end px-6 pt-2">
      <button type="button" onClick={onClick} disabled={disabled} className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-neutral-500 hover:bg-error-tint hover:text-error disabled:opacity-40">
        <Trash2 size={13} /> Clear bill
      </button>
    </div>
  )
}

/**
 * − / typed / + for a line's quantity. Going below one takes the line off;
 * a typed number is kept as typed until the field is left (`onCommit`).
 */
export function QuantityStepper({ label, quantity, value, max, onChange, onCommit, onRemove }) {
  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={() => (quantity <= 1 ? onRemove() : onChange(quantity - 1))}
        className="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 text-neutral-600 hover:border-primary hover:text-primary-text"
        aria-label={`One fewer ${label}`}
      >
        <Minus size={14} />
      </button>
      <input
        type="number"
        min="1"
        max={max}
        step="1"
        inputMode="numeric"
        value={value ?? quantity}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onCommit}
        className="h-8 w-12 rounded-lg border border-neutral-200 text-center text-sm font-semibold tabular-nums focus:border-primary focus:outline-none"
        aria-label={`Quantity of ${label}`}
      />
      <button
        type="button"
        onClick={() => onChange(max === undefined ? quantity + 1 : Math.min(max, quantity + 1))}
        disabled={max !== undefined && quantity >= max}
        className="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 text-neutral-600 hover:border-primary hover:text-primary-text disabled:cursor-not-allowed disabled:opacity-40"
        aria-label={`One more ${label}`}
      >
        <Plus size={14} />
      </button>
    </div>
  )
}

/**
 * One line of a bill: its name and price each (`detail`), the quantity, the
 * line's amount and ×. Below it (`children`): a price to set, or a warning.
 */
export function BillLineRow({ label, detail, stepper, amount, onRemove, children }) {
  return (
    <div className="px-3 py-2.5">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium" title={label}>
            {label}
          </p>
          {detail && <div className="truncate text-[11px] text-neutral-500">{detail}</div>}
        </div>
        {stepper}
        <span className="w-20 text-right text-sm font-medium tabular-nums">{amount}</span>
        <button type="button" onClick={onRemove} className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-error" aria-label={`Remove ${label}`}>
          <X size={16} />
        </button>
      </div>
      {children}
    </div>
  )
}

/** The lines of a bill in their box, or the note that it is empty. */
export function BillItems({ empty, emptyText, highlight, children }) {
  return (
    <div>
      <SectionLabel>Items</SectionLabel>
      {empty ? (
        <p className={`rounded-xl bg-neutral-50 px-4 py-6 text-center text-sm ${highlight ? 'text-error' : 'text-neutral-400'}`}>{emptyText}</p>
      ) : (
        <div className="divide-y divide-neutral-100 rounded-xl border border-neutral-200">{children}</div>
      )}
    </div>
  )
}

/**
 * Pay all of it now, or part (or none) of it and the rest later: a link that
 * opens a "Paying now" field. `amount` is '' while paying in full.
 */
export function PartPayment({ amount, total, onChange }) {
  const partPaid = amount !== '' && amount !== null && amount !== undefined
  if (!partPaid) {
    return (
      <button type="button" onClick={() => onChange(String(total))} className="text-xs font-semibold text-primary-text hover:underline">
        Part payment / pay later…
      </button>
    )
  }
  return (
    <div className="flex items-center gap-2">
      <label className="text-xs font-semibold uppercase tracking-wide text-neutral-500" htmlFor="paid-now">
        Paying now
      </label>
      <input
        id="paid-now"
        type="number"
        min="0"
        inputMode="decimal"
        value={amount}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 w-32 rounded-lg border border-neutral-200 px-2 text-right text-sm focus:border-primary focus:outline-none"
      />
      <button type="button" onClick={() => onChange('')} className="text-xs font-semibold text-neutral-500 hover:text-neutral-800">
        Pay in full
      </button>
    </div>
  )
}

/**
 * The foot of the bill, always in view: subtotal, discount, total, what is
 * left to pay later, the reason Charge can't go yet, and Charge itself.
 */
export function BillFooter({ subtotal, discount = 0, discountLabel = 'Discount', total, paidNow, currency, error, onCharge, isCharging, disabled }) {
  const label = paidNow < total ? (paidNow > 0 ? `Charge ${formatMoney(paidNow, currency)} now` : 'Save bill — pay later') : `Charge ${formatMoney(total, currency)}`
  return (
    <div className="border-t border-neutral-100 bg-neutral-50/60 px-6 py-5">
      <div className="space-y-1 text-sm">
        <div className="flex justify-between text-neutral-500">
          <span>Subtotal</span>
          <span>{formatMoney(subtotal, currency)}</span>
        </div>
        {discount > 0 && (
          <div className="flex justify-between text-primary-text">
            <span>{discountLabel}</span>
            <span>- {formatMoney(discount, currency)}</span>
          </div>
        )}
        <div className="flex items-baseline justify-between pt-1">
          <span className="font-semibold">Total</span>
          <span className="text-2xl font-bold">{formatMoney(total, currency)}</span>
        </div>
        {paidNow < total && (
          <div className="flex justify-between text-warning">
            <span>Left to pay later</span>
            <span>{formatMoney(total - paidNow, currency)}</span>
          </div>
        )}
      </div>

      {error && <p className="mt-3 rounded-xl bg-error-tint px-3 py-2.5 text-sm text-error">{error}</p>}

      <Button size="xl" className="mt-4 w-full" onClick={onCharge} isLoading={isCharging} disabled={disabled}>
        {label}
      </Button>
    </div>
  )
}
