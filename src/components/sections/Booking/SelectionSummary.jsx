import { X } from 'lucide-react'
import { useShowPrices } from '@/hooks/useShowPrices'
import { formatCurrency } from '@/utils/currency'

/**
 * "Your Selection" panel on the booking form (src/pages/Book.jsx) — lists
 * every checked service (including deals/packages, which are just services
 * in the "Deals & Packages" category) with its price and a remove control,
 * plus a running estimated total in the site's configured currency.
 * @param {{id:string, label:string, price:string, priceValue:number|null}[]} items
 * @param {(id: string) => void} onRemove
 * @param {string} [currency] ISO 4217 code, e.g. "PKR"
 */
export function SelectionSummary({ items, onRemove, currency }) {
  const showPrices = useShowPrices()

  if (items.length === 0) return null

  const total = items.reduce((sum, item) => sum + (item.priceValue ?? 0), 0)

  return (
    <div className="rounded-lg bg-neutral-50 p-6">
      <p className="text-xs font-semibold tracking-wide text-neutral-500 uppercase">
        Your Selection
      </p>

      <div className="mt-3 divide-y divide-neutral-200">
        {items.map((item) => (
          <div key={item.id} className="flex items-center justify-between gap-4 py-3">
            <span className="text-sm text-black">{item.label}</span>
            <span className="flex shrink-0 items-center gap-3">
              {showPrices && <span className="text-sm text-neutral-500">{item.price}</span>}
              <button
                type="button"
                onClick={() => onRemove(item.id)}
                aria-label={`Remove ${item.label}`}
                className="text-neutral-400 hover:text-black"
              >
                <X size={16} />
              </button>
            </span>
          </div>
        ))}
      </div>

      {showPrices && (
        <div className="mt-4 flex items-center justify-between border-t border-neutral-200 pt-4">
          <span className="text-xs font-semibold tracking-wide text-neutral-500 uppercase">
            Estimated Total
          </span>
          <span className="text-lg font-bold text-black">{formatCurrency(total, currency)}</span>
        </div>
      )}
    </div>
  )
}
