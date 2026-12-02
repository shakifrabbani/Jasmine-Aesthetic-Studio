import { useMemo, useRef, useState } from 'react'
import { Package, ShoppingBag } from 'lucide-react'
import { apiErrorMessage } from '../api/client'
import { useCart } from '../providers/CartContext'
import { useCatalog } from '../providers/CatalogContext'
import { useSession } from '../providers/SessionContext'
import { useSync } from '../providers/SyncContext'
import { useRegister } from '../providers/RegisterContext'
import { clampQuantity, isProductLine, lineQuantity, productLines, saleProblems, serviceCounts } from '../lib/sale'
import { KIND } from '../lib/outbox'
import { provisionalInvoice } from '../lib/register'
import { formatDateTime } from '../lib/format'
import { TopBar } from '../components/layout/TopBar'
import { MenuGrid } from '../components/sale/MenuGrid'
import { ProductGrid } from '../components/sale/ProductGrid'
import { CartPanel } from '../components/sale/CartPanel'
import { ReceiptView } from '../components/receipt/ReceiptView'
import { ErrorBanner, Spinner } from '../components/ui/Feedback'

const COUPON_PENDING = 'The coupon is being checked against this bill — try again in a moment.'

const freshPayment = { method: 'cash', tendered: '', reference: '' }

/**
 * Ring up a sale: menu on the left, the bill on the right. The menu is the
 * branch's services — and its products, on the second tab (a quantity each,
 * so a client can take several of one thing along with a service). Packages
 * live on their own Deals & Packages screen (anything added there still
 * lands on this bill). Charging posts the cart to /pos/checkout — the
 * server completes a booking per service (for staff/service reports),
 * takes the products off the branch's shelf, issues the invoice under this
 * branch's numbering and records the payment in this counter's session —
 * then the receipt prints from the server's invoice.
 *
 * The sale is saved on the till first (the outbox). With no connection, a
 * cash sale without a coupon is still taken: it prints a provisional
 * receipt and reaches the server, once, when the connection is back.
 */
export function SaleScreen({ prefs, onSaleCompleted }) {
  const cart = useCart()
  const { services, categories, products, takeStock, refreshProducts, staff, isLoading, error, reload, cachedAt } = useCatalog()
  const { settings } = useSession()
  const { connection, submit } = useSync()
  const register = useRegister()
  const [payment, setPayment] = useState(freshPayment)
  const [isCharging, setIsCharging] = useState(false)
  const [chargeError, setChargeError] = useState(null)
  const [attempted, setAttempted] = useState(false)
  const [menuTab, setMenuTab] = useState('services')
  const [completed, setCompleted] = useState(null) // { invoice, tendered }
  // A second tap while the first charge is in flight does nothing (the
  // idempotency key covers a retry after a lost reply; this covers a double tap).
  const inFlight = useRef(false)

  // How many of each service are on the bill (the menu shows it on the tile).
  const onBill = useMemo(() => serviceCounts(cart.lines), [cart.lines])
  // What is left of each counted product, from the till's current copy of the shelf.
  const stockOf = (line) => {
    const product = products.find((p) => p.uuid === line.productUuid)
    return product?.track_stock ? product.stock_quantity : null
  }
  const problems = saleProblems({ customer: cart.customer, staffUuid: cart.staffUuid, staffUuids: staff.map((member) => member.uuid), lines: cart.lines, offline: connection === 'offline', stockOf })

  // The "coupon is being checked" note goes once the check is done, so it never tells the cashier to wait for nothing.
  const shownChargeError = chargeError === COUPON_PENDING && !cart.couponPending ? null : chargeError

  const charge = async () => {
    if (inFlight.current) return
    setChargeError(null)
    setAttempted(true)
    if (Object.keys(problems).length > 0) return
    if (cart.couponPending) {
      setChargeError(COUPON_PENDING)
      return
    }

    const tendered = Number(payment.tendered) || 0
    if (payment.method === 'cash' && tendered > 0 && tendered < cart.paidNow) {
      setChargeError('The cash received is less than the amount being paid.')
      return
    }
    const offlineEligible = payment.method === 'cash' && !cart.coupon
    if (connection === 'offline' && !offlineEligible) {
      setChargeError(cart.coupon ? 'No connection: remove the coupon to take this sale offline (it needs the server).' : 'No connection: only cash can be taken offline.')
      return
    }
    if (register.needsDayOpen) {
      setChargeError('Open the counter (Day Open) before taking money.')
      return
    }

    inFlight.current = true
    setIsCharging(true)
    // The bill being charged — the cashier may switch tabs while it goes through.
    const tabId = cart.tabId
    const { idempotency_key: key, ...body } = cart.toCheckoutPayload(payment)
    const staffName = staff.find((member) => member.uuid === cart.staffUuid)?.name ?? null
    const snapshot = { lines: cart.lines, customer: cart.customer, subtotal: cart.subtotal, discountAmount: cart.discountAmount, total: cart.total, paid: cart.paidNow }
    try {
      const result = await submit({
        client_uuid: key,
        kind: KIND.checkout,
        ...register.transactionFields(),
        payload: body,
        meta: {
          label: `${body.name} · ${body.phone}`,
          total: cart.total,
          cashAmount: payment.method === 'cash' ? cart.paidNow : 0,
          // Aligned with the bill's service_uuids (products carry their own price in the payload).
          chargedPrices: cart.lines.filter((line) => !isProductLine(line)).flatMap((line) => Array.from({ length: lineQuantity(line) }, () => Number(line.unitPrice) || 0)),
          offlineEligible,
          staffName,
        },
      })
      const change = payment.method === 'cash' && tendered > 0 ? tendered : null
      if (result.status === 'synced') {
        setCompleted({ invoice: result.response.invoice, tendered: change })
      } else {
        setCompleted({
          invoice: provisionalInvoice({ ...snapshot, staffName, recordedAt: result.row.recorded_at, paymentMethod: payment.method, reference: key }),
          tendered: change,
          provisional: true,
        })
      }
      // The units sold are off the shelf, as far as this till knows, from now.
      takeStock(productLines(snapshot.lines).map((line) => ({ uuid: line.productUuid, quantity: clampQuantity(line.quantity) })))
      cart.finish(tabId)
      setPayment(freshPayment)
      setAttempted(false)
      onSaleCompleted?.()
    } catch (err) {
      // Refused: everything typed stays on the bill to correct and charge again (as a new sale).
      cart.renewSaleKey(tabId)
      // Stock or a price changed under this till: take the current ones so the cashier can correct the bill.
      if (err?.response?.status === 422 && Object.keys(err.response.data?.errors ?? {}).some((field) => field.startsWith('products'))) refreshProducts()
      setChargeError(apiErrorMessage(err, 'The sale could not be completed.'))
    } finally {
      inFlight.current = false
      setIsCharging(false)
    }
  }

  if (completed) {
    return (
      <div className="flex h-full flex-1 flex-col">
        <TopBar title="Sale complete" subtitle={completed.provisional ? 'Saved on this till — it gets its bill number when the till syncs.' : 'Print the receipt, then start the next sale.'} />
        <ReceiptView
          invoice={completed.invoice}
          tendered={completed.tendered}
          autoPrint={prefs.autoPrint}
          paperWidth={prefs.paperWidth}
          title={completed.provisional ? 'Sale saved offline' : undefined}
          onDone={() => setCompleted(null)}
        />
      </div>
    )
  }

  return (
    <div className="flex h-full flex-1">
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar title="Services" subtitle="Tap services and products to add them to the bill, then fill in the client and who served them." />
        <div className="flex min-h-0 flex-1 flex-col px-8 pt-6 max-[1199px]:px-5">
          {cachedAt && (
            <p className="mb-3 rounded-xl bg-warning-tint px-4 py-2 text-xs text-warning">
              Offline — selling from the menu this till saved {formatDateTime(cachedAt)}. Any price changed since is flagged for the admin when the sale syncs.
            </p>
          )}
          {error ? (
            <ErrorBanner onRetry={reload}>Couldn&apos;t load the service menu. {apiErrorMessage(error)}</ErrorBanner>
          ) : isLoading ? (
            <Spinner label="Loading the menu…" />
          ) : (
            <>
              <div className="mb-4 flex shrink-0 gap-2" role="tablist" aria-label="Menu">
                <MenuTab active={menuTab === 'services'} onClick={() => setMenuTab('services')} icon={ShoppingBag} label="Services" />
                <MenuTab active={menuTab === 'products'} onClick={() => setMenuTab('products')} icon={Package} label="Products" count={cart.lines.filter(isProductLine).length} />
              </div>
              {menuTab === 'products' ? (
                <ProductGrid />
              ) : (
                <MenuGrid services={services} categories={categories} onBill={onBill} onAdd={cart.addService} onRemoveOne={cart.removeOneService} currency={settings?.currency ?? 'PKR'} />
              )}
            </>
          )}
        </div>
      </div>

      <CartPanel payment={payment} onPaymentChange={setPayment} onCharge={charge} isCharging={isCharging} error={shownChargeError ?? (attempted ? (Object.values(problems)[0] ?? null) : null)} problems={attempted ? problems : {}} />
    </div>
  )
}

/** One of the menu's two tabs; `count` is how many of its items are already on the bill. */
function MenuTab({ active, onClick, icon: Icon, label, count = 0 }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition-colors ${
        active ? 'bg-primary text-white shadow-md shadow-primary/25' : 'bg-white text-neutral-600 hover:bg-primary-tint hover:text-primary-text'
      }`}
    >
      <Icon size={16} />
      {label}
      {count > 0 && <span className={`rounded-full px-1.5 text-xs font-bold ${active ? 'bg-white text-primary-text' : 'bg-primary text-white'}`}>{count}</span>}
    </button>
  )
}
