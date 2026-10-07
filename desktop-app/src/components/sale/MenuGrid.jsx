import { useMemo, useState } from 'react'
import { Check, Clock, Search, X } from 'lucide-react'
import { formatMoney } from '../../lib/format'

/**
 * Tap-to-add service tiles with a search box and category chips. A ticked
 * tile is already in the cart; tapping it again takes it out.
 */
export function MenuGrid({ services, selectedUuids, onToggle, currency }) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')

  const categories = useMemo(() => Array.from(new Set(services.map((s) => s.category || 'Other'))).sort(), [services])

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase()
    return services.filter(
      (service) =>
        (category === 'all' || (service.category || 'Other') === category) &&
        (!term || service.name.toLowerCase().includes(term) || (service.category ?? '').toLowerCase().includes(term)),
    )
  }, [services, query, category])

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="relative">
        <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search the menu — e.g. gel, acrylic, pedicure…"
          className="h-12 w-full rounded-2xl border border-neutral-200 bg-white pl-11 pr-10 text-[15px] shadow-soft focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
        {query && (
          <button type="button" onClick={() => setQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-neutral-400 hover:text-neutral-700" aria-label="Clear search">
            <X size={17} />
          </button>
        )}
      </div>

      <div className="scrollbar-hide mt-4 flex shrink-0 gap-2 overflow-x-auto pb-1">
        {['all', ...categories].map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setCategory(value)}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
              category === value ? 'bg-primary text-white shadow-md shadow-primary/25' : 'bg-white text-neutral-600 hover:bg-primary-tint hover:text-primary-text'
            }`}
          >
            {value === 'all' ? 'All services' : value}
          </button>
        ))}
      </div>

      <div className="scrollbar-thin mt-4 grid min-h-0 flex-1 auto-rows-min grid-cols-2 gap-3 overflow-y-auto pb-4 pr-1 xl:grid-cols-3">
        {visible.map((service) => {
          const selected = selectedUuids.has(service.uuid)
          const discounted = service.discount_price != null && service.discount_price < service.price

          return (
            <button
              key={service.uuid}
              type="button"
              onClick={() => onToggle(service)}
              className={`relative flex min-h-[112px] flex-col justify-between rounded-2xl border p-4 text-left transition ${
                selected ? 'border-primary bg-primary-tint ring-2 ring-primary/30' : 'border-neutral-200 bg-white hover:border-primary/40 hover:shadow-soft'
              }`}
            >
              {selected && (
                <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-white">
                  <Check size={15} strokeWidth={3} />
                </span>
              )}
              <div className="pr-7">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-400">{service.category}</p>
                <p className="mt-0.5 font-semibold leading-snug text-neutral-900">{service.name}</p>
              </div>
              <div className="mt-3 flex items-end justify-between gap-2">
                <span className="flex items-center gap-1 text-xs text-neutral-500">
                  {service.duration_minutes ? (
                    <>
                      <Clock size={12} /> {service.duration_minutes} min
                    </>
                  ) : null}
                </span>
                <span className="text-right">
                  {discounted && <span className="block text-[11px] text-neutral-400 line-through">{formatMoney(service.price, currency)}</span>}
                  <span className="font-bold text-primary-text">{formatMoney(service.effective_price, currency)}</span>
                </span>
              </div>
            </button>
          )
        })}
        {visible.length === 0 && <p className="col-span-full py-10 text-center text-sm text-neutral-400">Nothing on the menu matches “{query}”.</p>}
      </div>
    </div>
  )
}
