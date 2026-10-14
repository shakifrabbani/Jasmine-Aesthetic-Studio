import { useMemo, useState } from 'react'
import { posApi } from '../api/posApi'
import { apiErrorMessage } from '../api/client'
import { useCart } from '../providers/CartContext'
import { useCatalog } from '../providers/CatalogContext'
import { useSession } from '../providers/SessionContext'
import { TopBar } from '../components/layout/TopBar'
import { MenuGrid } from '../components/sale/MenuGrid'
import { CartPanel } from '../components/sale/CartPanel'
import { ReceiptView } from '../components/receipt/ReceiptView'
import { ErrorBanner, Spinner } from '../components/ui/Feedback'

const freshPayment = { method: 'cash', tendered: '', reference: '' }

/**
 * Ring up a sale: menu on the left, the bill on the right. The menu is the
 * branch's services only — packages live on their own Deals & Packages
 * screen (anything added there still lands on this bill). Charging posts
 * the cart to /pos/checkout — the server completes a booking per service
 * (for staff/service reports), issues the invoice under this branch's
 * numbering and records the payment — then the receipt prints from the
 * server's invoice.
 */
export function SaleScreen({ prefs, onSaleCompleted }) {
  const cart = useCart()
  const { services, categories, isLoading, error, reload } = useCatalog()
  const { settings } = useSession()
  const [payment, setPayment] = useState(freshPayment)
  const [isCharging, setIsCharging] = useState(false)
  const [chargeError, setChargeError] = useState(null)
  const [completed, setCompleted] = useState(null) // { invoice, tendered }

  const selectedUuids = useMemo(() => new Set(cart.lines.filter((l) => l.serviceUuid).map((l) => l.serviceUuid)), [cart.lines])

  const charge = async () => {
    setChargeError(null)
    const tendered = Number(payment.tendered) || 0
    if (payment.method === 'cash' && tendered > 0 && tendered < cart.total) {
      setChargeError('The cash received is less than the total.')
      return
    }

    setIsCharging(true)
    try {
      const result = await posApi.checkout(cart.toCheckoutPayload(payment))
      setCompleted({ invoice: result.invoice, tendered: payment.method === 'cash' && tendered > 0 ? tendered : null })
      cart.clear()
      setPayment(freshPayment)
      onSaleCompleted?.()
    } catch (err) {
      setChargeError(apiErrorMessage(err, 'The sale could not be completed.'))
    } finally {
      setIsCharging(false)
    }
  }

  if (completed) {
    return (
      <div className="flex h-full flex-1 flex-col">
        <TopBar title="Sale complete" subtitle="Print the receipt, then start the next sale." />
        <ReceiptView invoice={completed.invoice} tendered={completed.tendered} autoPrint={prefs.autoPrint} onDone={() => setCompleted(null)} />
      </div>
    )
  }

  return (
    <div className="flex h-full flex-1">
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar title="Services" subtitle="Tap services to add them to the bill. Prices can be adjusted on the right." />
        <div className="flex min-h-0 flex-1 flex-col px-8 pt-6">
          {error ? (
            <ErrorBanner onRetry={reload}>Couldn&apos;t load the service menu. {apiErrorMessage(error)}</ErrorBanner>
          ) : isLoading ? (
            <Spinner label="Loading the menu…" />
          ) : (
            <MenuGrid services={services} categories={categories} selectedUuids={selectedUuids} onToggle={cart.toggleService} currency={settings?.currency ?? 'PKR'} />
          )}
        </div>
      </div>

      <CartPanel payment={payment} onPaymentChange={setPayment} onCharge={charge} isCharging={isCharging} error={chargeError} />
    </div>
  )
}
