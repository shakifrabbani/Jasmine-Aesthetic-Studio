import { Lock, Minus, Plus, Trash2, WifiOff, X } from 'lucide-react'
import { posApi } from '../../api/posApi'
import { useCart } from '../../providers/CartContext'
import { useCatalog } from '../../providers/CatalogContext'
import { useSession } from '../../providers/SessionContext'
import { useSync } from '../../providers/SyncContext'
import { formatMoney } from '../../lib/format'
import { checkoutSale, clampQuantity, isProductLine, lineAmount, lineQuantity, maxQuantityOf, priceProblem, stockProblem } from '../../lib/sale'
import { Button } from '../ui/Button'
import { SelectField } from '../ui/Field'
import { BillTabs } from './BillTabs'
import { CouponControl } from './CouponControl'
import { CustomerLookup } from './CustomerLookup'
import { PaymentControl } from './PaymentControls'

/**
 * The right-hand bill: who it's for and who did the work (all required),
 * the menu items on it (only open-price items take a price of their own;
 * a product line has a quantity), a coupon (the only discount a bill can
 * have — it takes money off the services, not the products), payment — and
 * Charge. `problems` are the fields
 * still missing, shown once Charge has been pressed.
 *
 * Offline, a bill can only be paid in cash and takes no coupon: the server
 * has to see a coupon to honour it, and only cash can be counted in the
 * drawer while it can't be reached.
 */
export function CartPanel({ payment, onPaymentChange, onCharge, isCharging, error, problems = {} }) {
  const cart = useCart()
  const { staff, products } = useCatalog()
  const { settings, paymentMethods } = useSession()
  const { connection } = useSync()
  const offline = connection === 'offline'
  const currency = settings?.currency ?? 'PKR'
  const methods = offline ? [{ value: 'cash', label: 'Cash' }] : paymentMethods
  const partPaid = cart.amountPaid !== '' && cart.amountPaid !== null && cart.amountPaid !== undefined

  const isEmpty = cart.lines.length === 0
  // What is left of each counted product (null = not counted) — from the till's current copy of the shelf.
  const stockOf = (line) => {
    const product = products.find((p) => p.uuid === line.productUuid)
    return product?.track_stock ? product.stock_quantity : null
  }
  const hasServices = cart.lines.some((line) => !isProductLine(line))
  // The bill the coupon is quoted against (its key is cart.couponBillKey).
  const couponBill = checkoutSale({ lines: cart.lines, customer: cart.customer, staffUuid: cart.staffUuid })
  const checkCoupon = (code, config) =>
    posApi.checkCoupon({ code, phone: couponBill.phone || undefined, service_uuids: couponBill.service_uuids, service_prices: couponBill.service_prices }, config)

  return (
    <aside className="flex h-full w-[440px] shrink-0 flex-col border-l max-[1199px]:w-[420px] border-neutral-200 bg-white">
      <BillTabs />
      {!isEmpty && (
        <div className="flex justify-end px-6 pt-2">
          <button type="button" onClick={cart.clear} className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-neutral-500 hover:bg-error-tint hover:text-error">
            <Trash2 size={13} /> Clear bill
          </button>
        </div>
      )}

      <div className="scrollbar-thin flex-1 space-y-5 overflow-y-auto px-6 py-5">
        <CustomerLookup customer={cart.customer} onChange={cart.setCustomer} errors={problems} />

        <SelectField
          label="Served by *"
          placeholder="Choose who served the client"
          options={staff.map((member) => ({ value: member.uuid, label: member.designation ? `${member.name} — ${member.designation}` : member.name }))}
          value={cart.staffUuid}
          onChange={(e) => cart.setStaffUuid(e.target.value)}
          error={problems.staff}
          required
        />

        <div>
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-neutral-500">Items</span>
          {isEmpty ? (
            <p className={`rounded-xl bg-neutral-50 px-4 py-6 text-center text-sm ${problems.lines ? 'text-error' : 'text-neutral-400'}`}>
              Tap services, deals or products to add them.
            </p>
          ) : (
            <div className="divide-y divide-neutral-100 rounded-xl border border-neutral-200">
              {cart.lines.map((line) => {
                if (isProductLine(line)) return <ProductLine key={line.id} line={line} cart={cart} currency={currency} shortage={offline ? null : stockProblem(line, stockOf(line))} />
                return <ServiceLine key={line.id} line={line} cart={cart} currency={currency} />
              })}
            </div>
          )}
        </div>

        {!isEmpty && (
          <>
            {offline && !cart.coupon ? (
              <p className="flex items-center gap-2 rounded-xl bg-neutral-50 px-3 py-2.5 text-xs text-neutral-500">
                <WifiOff size={14} className="shrink-0" /> Offline: cash only, and coupons can&apos;t be used until the till is back online.
              </p>
            ) : !hasServices && !cart.coupon ? (
              <p className="rounded-xl bg-neutral-50 px-3 py-2.5 text-xs text-neutral-500">A coupon takes money off the services on a bill, not its products — add a service or deal to use one.</p>
            ) : (
              <CouponControl
                coupon={cart.coupon}
                onApply={cart.setCoupon}
                onRemove={() => cart.setCoupon(null)}
                check={checkCoupon}
                billKey={cart.couponBillKey}
                currency={currency}
              />
            )}
            <PaymentControl methods={methods} payment={payment} onChange={onPaymentChange} total={cart.paidNow} currency={currency} />
            <div>
              {partPaid ? (
                <div className="flex items-center gap-2">
                  <label className="text-xs font-semibold uppercase tracking-wide text-neutral-500" htmlFor="paid-now">
                    Paying now
                  </label>
                  <input
                    id="paid-now"
                    type="number"
                    min="0"
                    inputMode="decimal"
                    value={cart.amountPaid}
                    onChange={(e) => cart.setAmountPaid(e.target.value)}
                    className="h-9 w-32 rounded-lg border border-neutral-200 px-2 text-right text-sm focus:border-primary focus:outline-none"
                  />
                  <button type="button" onClick={() => cart.setAmountPaid('')} className="text-xs font-semibold text-neutral-500 hover:text-neutral-800">
                    Pay in full
                  </button>
                </div>
              ) : (
                <button type="button" onClick={() => cart.setAmountPaid(String(cart.total))} className="text-xs font-semibold text-primary-text hover:underline">
                  Part payment / pay later…
                </button>
              )}
            </div>
          </>
        )}
      </div>

      <div className="border-t border-neutral-100 bg-neutral-50/60 px-6 py-5">
        <div className="space-y-1 text-sm">
          <div className="flex justify-between text-neutral-500">
            <span>Subtotal</span>
            <span>{formatMoney(cart.subtotal, currency)}</span>
          </div>
          {cart.discountAmount > 0 && (
            <div className="flex justify-between text-primary-text">
              <span>{cart.coupon ? `Coupon ${cart.coupon.code}` : 'Discount'}</span>
              <span>- {formatMoney(cart.discountAmount, currency)}</span>
            </div>
          )}
          <div className="flex items-baseline justify-between pt-1">
            <span className="font-semibold">Total</span>
            <span className="text-2xl font-bold">{formatMoney(cart.total, currency)}</span>
          </div>
          {cart.paidNow < cart.total && (
            <div className="flex justify-between text-warning">
              <span>Left to pay later</span>
              <span>{formatMoney(cart.total - cart.paidNow, currency)}</span>
            </div>
          )}
        </div>

        {error && <p className="mt-3 rounded-xl bg-error-tint px-3 py-2.5 text-sm text-error">{error}</p>}

        <Button size="xl" className="mt-4 w-full" onClick={onCharge} isLoading={isCharging} disabled={isEmpty || cart.total <= 0}>
          {cart.paidNow < cart.total ? (cart.paidNow > 0 ? `Charge ${formatMoney(cart.paidNow, currency)} now` : 'Save bill — pay later') : `Charge ${formatMoney(cart.total, currency)}`}
        </Button>
      </div>
    </aside>
  )
}

/**
 * A product on the bill: its price each, how many (− / + or typed), the line
 * total, and — online — a warning when the shelf can't cover it.
 */
function ProductLine({ line, cart, currency, shortage }) {
  return (
    <div className="px-3 py-2.5">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{line.label}</p>
          <p className="text-[11px] text-neutral-500">{formatMoney(line.unitPrice, currency)} each</p>
        </div>
        <QuantityStepper line={line} cart={cart} />
        <span className="w-20 text-right text-sm font-medium tabular-nums">{formatMoney(lineAmount(line), currency)}</span>
        <button type="button" onClick={() => cart.removeLine(line.id)} className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-error" aria-label={`Remove ${line.label}`}>
          <X size={16} />
        </button>
      </div>
      {shortage && <p className="mt-1 text-[11px] text-error">{shortage}</p>}
    </div>
  )
}

/**
 * − / typed / + for a line's quantity. Going below one takes the line off the
 * bill; the typed number is kept as typed until the field is left, then
 * brought inside what a line can carry.
 */
function QuantityStepper({ line, cart }) {
  const quantity = lineQuantity(line)
  const max = maxQuantityOf(line)

  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={() => (quantity <= 1 ? cart.removeLine(line.id) : cart.setLineQuantity(line.id, quantity - 1))}
        className="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 text-neutral-600 hover:border-primary hover:text-primary-text"
        aria-label={`One fewer ${line.label}`}
      >
        <Minus size={14} />
      </button>
      <input
        type="number"
        min="1"
        max={max}
        step="1"
        inputMode="numeric"
        value={line.quantity ?? 1}
        onChange={(e) => cart.setLineQuantity(line.id, e.target.value)}
        onBlur={() => cart.setLineQuantity(line.id, clampQuantity(line.quantity, max))}
        className="h-8 w-12 rounded-lg border border-neutral-200 text-center text-sm font-semibold tabular-nums focus:border-primary focus:outline-none"
        aria-label={`Quantity of ${line.label}`}
      />
      <button
        type="button"
        onClick={() => cart.setLineQuantity(line.id, Math.min(max, quantity + 1))}
        disabled={quantity >= max}
        className="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 text-neutral-600 hover:border-primary hover:text-primary-text disabled:cursor-not-allowed disabled:opacity-40"
        aria-label={`One more ${line.label}`}
      >
        <Plus size={14} />
      </button>
    </div>
  )
}

/**
 * A service or deal on the bill: its price each, how many, the line total.
 * An open-price item takes its price (each) on a row of its own.
 */
function ServiceLine({ line, cart, currency }) {
  const lineError = line.priceEditable ? priceProblem(line.unitPrice) : null

  return (
    <div className="px-3 py-2.5">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{line.label}</p>
          {!line.priceEditable && (
            <p className="flex items-center gap-1 text-[11px] text-neutral-500" title="Menu price — fixed">
              <Lock size={10} className="text-neutral-400" aria-hidden="true" />
              {formatMoney(line.unitPrice, currency)} each
            </p>
          )}
        </div>
        <QuantityStepper line={line} cart={cart} />
        <span className="w-20 text-right text-sm font-medium tabular-nums">{formatMoney(lineAmount(line), currency)}</span>
        <button type="button" onClick={() => cart.removeLine(line.id)} className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-error" aria-label={`Remove ${line.label}`}>
          <X size={16} />
        </button>
      </div>
      {line.priceEditable && (
        <div className="mt-1.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            {lineError ? (
              <p className="text-[11px] text-error">{lineError}</p>
            ) : (
              Number(line.unitPrice) !== line.catalogPrice && <p className="text-[11px] text-warning">Priced at the till (menu {formatMoney(line.catalogPrice, currency)})</p>
            )}
          </div>
          <label className="flex items-center gap-2 text-[11px] text-neutral-500">
            Price each
            <input
              type="number"
              min="0.01"
              step="any"
              inputMode="decimal"
              value={line.unitPrice}
              onChange={(e) => cart.setLinePrice(line.id, e.target.value)}
              className={`h-9 w-24 rounded-lg border px-2 text-right text-sm text-neutral-900 focus:border-primary focus:outline-none ${lineError ? 'border-error' : 'border-neutral-200'}`}
              aria-label={`Price for ${line.label}`}
            />
          </label>
        </div>
      )}
    </div>
  )
}
