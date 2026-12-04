import { Lock, WifiOff } from 'lucide-react'
import { posApi } from '../../api/posApi'
import { useCart } from '../../providers/CartContext'
import { useCatalog } from '../../providers/CatalogContext'
import { useSession } from '../../providers/SessionContext'
import { useSync } from '../../providers/SyncContext'
import { formatMoney } from '../../lib/format'
import { checkoutSale, clampQuantity, isProductLine, lineAmount, lineQuantity, maxQuantityOf, priceProblem, stockProblem } from '../../lib/sale'
import { SelectField } from '../ui/Field'
import { BillTabs } from './BillTabs'
import { BillFooter, BillItems, BillLineRow, BillPanel, ClearBillButton, PartPayment, QuantityStepper } from './BillParts'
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
    <BillPanel>
      <BillTabs />
      {!isEmpty && <ClearBillButton onClick={cart.clear} />}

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

        <BillItems empty={isEmpty} emptyText="Tap services, deals or products to add them." highlight={Boolean(problems.lines)}>
          {cart.lines.map((line) =>
            isProductLine(line) ? (
              <ProductLine key={line.id} line={line} cart={cart} currency={currency} shortage={offline ? null : stockProblem(line, stockOf(line))} />
            ) : (
              <ServiceLine key={line.id} line={line} cart={cart} currency={currency} />
            ),
          )}
        </BillItems>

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
            <PartPayment amount={cart.amountPaid} total={cart.total} onChange={cart.setAmountPaid} />
          </>
        )}
      </div>

      <BillFooter
        subtotal={cart.subtotal}
        discount={cart.discountAmount}
        discountLabel={cart.coupon ? `Coupon ${cart.coupon.code}` : 'Discount'}
        total={cart.total}
        paidNow={cart.paidNow}
        currency={currency}
        error={error}
        onCharge={onCharge}
        isCharging={isCharging}
        disabled={isEmpty || cart.total <= 0}
      />
    </BillPanel>
  )
}

/** The quantity of a line on the cart, through the shared stepper. */
function CartStepper({ line, cart }) {
  const max = maxQuantityOf(line)
  return (
    <QuantityStepper
      label={line.label}
      quantity={lineQuantity(line)}
      value={line.quantity ?? 1}
      max={max}
      onChange={(next) => cart.setLineQuantity(line.id, next)}
      onCommit={() => cart.setLineQuantity(line.id, clampQuantity(line.quantity, max))}
      onRemove={() => cart.removeLine(line.id)}
    />
  )
}

/**
 * A product on the bill: its price each, how many (− / + or typed), the line
 * total, and — online — a warning when the shelf can't cover it.
 */
function ProductLine({ line, cart, currency, shortage }) {
  return (
    <BillLineRow
      label={line.label}
      detail={`${formatMoney(line.unitPrice, currency)} each`}
      stepper={<CartStepper line={line} cart={cart} />}
      amount={formatMoney(lineAmount(line), currency)}
      onRemove={() => cart.removeLine(line.id)}
    >
      {shortage && <p className="mt-1 text-[11px] text-error">{shortage}</p>}
    </BillLineRow>
  )
}

/**
 * A service or deal on the bill: its price each, how many, the line total.
 * An open-price item takes its price (each) on a row of its own.
 */
function ServiceLine({ line, cart, currency }) {
  const lineError = line.priceEditable ? priceProblem(line.unitPrice) : null

  return (
    <BillLineRow
      label={line.label}
      detail={
        !line.priceEditable && (
          <span className="flex items-center gap-1" title="Menu price — fixed">
            <Lock size={10} className="text-neutral-400" aria-hidden="true" />
            {formatMoney(line.unitPrice, currency)} each
          </span>
        )
      }
      stepper={<CartStepper line={line} cart={cart} />}
      amount={formatMoney(lineAmount(line), currency)}
      onRemove={() => cart.removeLine(line.id)}
    >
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
    </BillLineRow>
  )
}
