import { Clock, Plus, Sparkles } from 'lucide-react'
import { useCart } from '../providers/CartContext'
import { useCatalog } from '../providers/CatalogContext'
import { useSession } from '../providers/SessionContext'
import { formatMoney } from '../lib/format'
import { apiErrorMessage } from '../api/client'
import { TopBar } from '../components/layout/TopBar'
import { EmptyState, ErrorBanner, Spinner } from '../components/ui/Feedback'

/**
 * Bundled packages (managed by the Super Admin as services in the "Deals &
 * Packages" category). Tapping one adds it to the current bill and opens
 * New Sale, where more services can be added before charging.
 */
export function DealsScreen({ onNavigate }) {
  const { deals, isLoading, error, reload } = useCatalog()
  const { addService } = useCart()
  const { settings } = useSession()
  const currency = settings?.currency ?? 'PKR'

  const add = (deal) => {
    addService(deal)
    onNavigate('sale')
  }

  return (
    <div className="flex h-full flex-1 flex-col">
      <TopBar title="Deals & Packages" subtitle="Tap a package to add it to the bill." />
      <div className="scrollbar-thin flex-1 overflow-y-auto px-8 py-6">
        {error ? (
          <ErrorBanner onRetry={reload}>{apiErrorMessage(error)}</ErrorBanner>
        ) : isLoading ? (
          <Spinner label="Loading packages…" />
        ) : deals.length === 0 ? (
          <EmptyState icon={Sparkles} title="No packages right now" description="The Super Admin can add deals from the admin panel (Catalogue → Deals & Packages)." />
        ) : (
          <div className="grid grid-cols-2 gap-5 xl:grid-cols-3">
            {deals.map((deal) => (
              <button
                key={deal.uuid}
                type="button"
                onClick={() => add(deal)}
                className="group flex flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white text-left shadow-soft transition hover:border-primary/40 hover:shadow-soft-lg"
              >
                <div className="relative aspect-[16/9] bg-gradient-to-br from-primary-tint via-white to-brand-blush">
                  {deal.image_url ? (
                    <img src={deal.image_url} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center">
                      <Sparkles size={42} strokeWidth={1.3} className="text-primary/60" />
                    </div>
                  )}
                  <span className="absolute right-3 top-3 rounded-full bg-white/95 px-3 py-1 text-sm font-bold text-primary-text shadow">
                    {formatMoney(deal.effective_price, currency)}
                  </span>
                </div>
                <div className="flex flex-1 flex-col gap-2 p-5">
                  <p className="text-lg font-semibold leading-snug">{deal.name}</p>
                  <p className="line-clamp-3 text-sm text-neutral-500">{deal.description}</p>
                  <div className="mt-auto flex items-center justify-between pt-3">
                    <span className="flex items-center gap-1 text-xs text-neutral-500">
                      {deal.duration_minutes ? (
                        <>
                          <Clock size={13} /> {deal.duration_minutes} min
                        </>
                      ) : null}
                    </span>
                    <span className="flex items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-white transition group-hover:bg-primary-hover">
                      <Plus size={14} /> Add to bill
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
