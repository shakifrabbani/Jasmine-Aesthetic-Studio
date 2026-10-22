import { useMemo, useState } from 'react'
import { Check, Minus, Package, Plus, Search, X } from 'lucide-react'
import { useCart } from '../../providers/CartContext'
import { useCatalog } from '../../providers/CatalogContext'
import { useSession } from '../../providers/SessionContext'
import { useSync } from '../../providers/SyncContext'
import { clampQuantity } from '../../lib/sale'
import { formatMoney } from '../../lib/format'
import { EmptyState } from '../ui/Feedback'

/**
 * The branch's products, next to its services: tap one to put it on the
 * bill, tap again (or +) for another, − for one fewer. Each tile shows the
 * price and what is left on the shelf; a product with none left can't be
 * added while the till is online (offline it sells from the saved count and
 * the server flags any shortfall). The bill itself is the panel on the right —
 * the same one the services go on.
 */
export function ProductGrid() {
  const { products } = useCatalog()
  const { lines, addProduct, setLineQuantity, removeLine } = useCart()
  const { settings } = useSession()
  const { connection } = useSync()
  const offline = connection === 'offline'
  const currency = settings?.currency ?? 'PKR'
  const [query, setQuery] = useState('')

  const onBill = useMemo(() => new Map(lines.filter((line) => line.productUuid).map((line) => [line.productUuid, line])), [lines])

  const term = query.trim().toLowerCase()
  const shown = term ? products.filter((p) => p.name.toLowerCase().includes(term) || (p.sku ?? '').toLowerCase().includes(term)) : products

  const stepDown = (line) => {
    const next = clampQuantity(line.quantity) - 1
    if (next < 1) removeLine(line.id)
    else setLineQuantity(line.id, next)
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="relative">
        <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search products — name or code…"
          className="h-12 w-full rounded-2xl border border-neutral-200 bg-white pl-11 pr-10 text-[15px] shadow-soft focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
        {query && (
          <button type="button" onClick={() => setQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-neutral-400 hover:text-neutral-700" aria-label="Clear search">
            <X size={17} />
          </button>
        )}
      </div>

      <p className="mt-4 shrink-0 text-sm text-neutral-500">Tap a product to add it to the bill — tap again, or use + / −, to change how many.</p>

      {products.length === 0 ? (
        <EmptyState icon={Package} title="No products yet" description="Products are added in the admin panel (Products) by this branch's admin or the Super Admin." />
      ) : shown.length === 0 ? (
        <p className="py-10 text-center text-sm text-neutral-400">No product matches “{query.trim()}”.</p>
      ) : (
        <div className="scrollbar-thin mt-3 grid min-h-0 flex-1 auto-rows-min grid-cols-2 gap-3 overflow-y-auto pb-4 pr-1 xl:grid-cols-3">
          {shown.map((product) => {
            const line = onBill.get(product.uuid)
            const quantity = line ? clampQuantity(line.quantity) : 0
            const stock = product.track_stock ? product.stock_quantity : null
            const soldOut = stock !== null && stock <= 0
            // Online, the bill can't hold more than is on the shelf.
            const atLimit = !offline && stock !== null && quantity >= stock
            const blocked = !offline && (soldOut || atLimit)

            return (
              <div
                key={product.uuid}
                className={`relative flex flex-col overflow-hidden rounded-2xl border bg-white transition ${
                  quantity > 0 ? 'border-primary ring-2 ring-primary/30' : 'border-neutral-200 hover:border-primary/40 hover:shadow-soft'
                } ${soldOut && !offline && quantity === 0 ? 'opacity-60' : ''}`}
              >
                <button type="button" disabled={blocked} onClick={() => addProduct(product)} className="flex flex-1 flex-col text-left disabled:cursor-not-allowed">
                  <div className="relative flex aspect-[16/9] items-center justify-center overflow-hidden bg-gradient-to-br from-primary-tint via-white to-brand-blush">
                    <ProductArt src={product.image_url} />
                    {quantity > 0 && (
                      <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-white shadow">
                        <Check size={12} strokeWidth={3} /> {quantity} on the bill
                      </span>
                    )}
                    <span className="absolute bottom-2 right-2 rounded-full bg-white/95 px-2.5 py-0.5 text-xs font-bold text-primary-text shadow-sm">{formatMoney(product.price, currency)}</span>
                  </div>
                  <div className="px-3.5 py-3">
                    <p className="text-[15px] font-semibold leading-snug text-neutral-900">{product.name}</p>
                    <p className={`mt-0.5 text-xs ${soldOut ? 'font-semibold text-error' : product.is_low_stock ? 'font-semibold text-warning' : 'text-neutral-500'}`}>
                      {stock === null ? 'Always available' : soldOut ? 'Out of stock' : `${stock} in stock`}
                    </p>
                  </div>
                </button>

                {quantity > 0 && (
                  <div className="flex items-center justify-between border-t border-neutral-100 bg-neutral-50 px-3 py-2">
                    <button
                      type="button"
                      onClick={() => stepDown(line)}
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-200 bg-white text-neutral-700 hover:border-primary hover:text-primary-text"
                      aria-label={`One fewer ${product.name}`}
                    >
                      <Minus size={16} />
                    </button>
                    <span className="min-w-8 text-center text-base font-bold tabular-nums">{quantity}</span>
                    <button
                      type="button"
                      disabled={blocked}
                      onClick={() => addProduct(product)}
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-200 bg-white text-neutral-700 hover:border-primary hover:text-primary-text disabled:cursor-not-allowed disabled:opacity-40"
                      aria-label={`One more ${product.name}`}
                    >
                      <Plus size={16} />
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

/** The product's picture, or the box icon when it has none or it fails to load. */
function ProductArt({ src }) {
  const [failed, setFailed] = useState(false)

  if (!src || failed) return <Package size={34} strokeWidth={1.3} className="text-primary/60" />

  return <img src={src} alt="" draggable="false" onError={() => setFailed(true)} className="h-full w-full object-cover" />
}
