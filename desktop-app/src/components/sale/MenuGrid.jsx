import { useMemo, useState } from 'react'
import { Check, ChevronLeft, Clock, Minus, Search, Sparkles, X } from 'lucide-react'
import { menuCategories, startingPrice } from '../../lib/catalog'
import { formatMoney } from '../../lib/format'

/** How a Studio service shows its price and time on its tile. */
function describeService(service, currency) {
  const discounted = service.discount_price != null && service.discount_price < service.price
  return {
    meta: service.duration_minutes ? (
      <>
        <Clock size={12} /> {service.duration_minutes} min
      </>
    ) : null,
    price: formatMoney(service.effective_price, currency),
    wasPrice: discounted ? formatMoney(service.price, currency) : null,
  }
}

/**
 * The menu in two steps: pick a category (photo tiles, in the order and with
 * the pictures set under Catalogue → Categories in the admin panel), then tap
 * its services onto the bill. Every tap on a service puts one more of it on
 * the bill (a tile shows how many, with a − to take one back off). Typing in the search box skips the steps and
 * looks through the whole menu.
 *
 * The Skin Clinic's counter uses the same grid for its treatments and
 * packages: `describe` says what a tile shows (its time and price),
 * `fromPrice` the "from" on a category, `noun` what the items are called, and
 * `flat` lists them all at once (no categories to step through).
 */
export function MenuGrid({
  services,
  categories: menuOrder,
  onBill,
  onAdd,
  onRemoveOne,
  currency,
  describe = describeService,
  fromPrice = startingPrice,
  noun = 'service',
  searchPlaceholder = 'Search the whole menu — e.g. gel, acrylic, facial…',
  emptyText = "There are no services on this branch's menu yet.",
  flat = false,
}) {
  const [query, setQuery] = useState('')
  const [openSlug, setOpenSlug] = useState(null)

  const categories = useMemo(() => menuCategories(services, menuOrder), [services, menuOrder])
  // Looked up on every render, so a category that leaves the menu on a
  // reload falls back to the category tiles instead of an empty page.
  const open = categories.find((category) => category.slug === openSlug) ?? null

  const term = query.trim().toLowerCase()
  const matches = useMemo(
    () => (term ? services.filter((service) => service.name.toLowerCase().includes(term) || (service.category ?? '').toLowerCase().includes(term)) : []),
    [services, term],
  )

  const view = term ? 'search' : flat ? 'all' : open ? `category:${open.slug}` : 'categories'
  const shown = term ? matches : flat ? services : (open?.services ?? [])

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="relative">
        <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={searchPlaceholder}
          className="h-12 w-full rounded-2xl border border-neutral-200 bg-white pl-11 pr-10 text-[15px] shadow-soft focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
        {query && (
          <button type="button" onClick={() => setQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-neutral-400 hover:text-neutral-700" aria-label="Clear search">
            <X size={17} />
          </button>
        )}
      </div>

      {term ? (
        <p className="mt-4 shrink-0 text-sm text-neutral-500">
          {matches.length} result{matches.length === 1 ? '' : 's'} for “{query.trim()}” across the menu
        </p>
      ) : flat ? (
        <p className="mt-4 shrink-0 text-sm text-neutral-500">Tap one to add it to the bill.</p>
      ) : open ? (
        <div className="scrollbar-hide mt-4 flex shrink-0 gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setOpenSlug(null)}
            className="flex shrink-0 items-center gap-1 rounded-full border border-neutral-200 bg-white py-2 pl-2.5 pr-4 text-sm font-semibold text-neutral-700 hover:border-primary/40 hover:text-primary-text"
          >
            <ChevronLeft size={16} /> Categories
          </button>
          {categories.map((category) => (
            <button
              key={category.slug}
              type="button"
              onClick={() => setOpenSlug(category.slug)}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                category.slug === open.slug ? 'bg-primary text-white shadow-md shadow-primary/25' : 'bg-white text-neutral-600 hover:bg-primary-tint hover:text-primary-text'
              }`}
            >
              {category.name}
            </button>
          ))}
        </div>
      ) : (
        <p className="mt-4 shrink-0 text-sm text-neutral-500">Choose a category to see its {noun}s.</p>
      )}

      {/* Keyed by view so each step (and each category) starts scrolled to the top. */}
      {view === 'categories' ? (
        <div key={view} className="scrollbar-thin mt-3 grid min-h-0 flex-1 auto-rows-min grid-cols-3 gap-3 overflow-y-auto pb-4 pr-1 xl:grid-cols-4 2xl:grid-cols-5">
          {categories.map((category) => (
            <CategoryTile
              key={category.slug}
              category={category}
              onBill={category.services.reduce((units, service) => units + (onBill.get(service.uuid) ?? 0), 0)}
              from={fromPrice(category.services)}
              noun={noun}
              currency={currency}
              onOpen={() => setOpenSlug(category.slug)}
            />
          ))}
          {categories.length === 0 && <p className="col-span-full py-10 text-center text-sm text-neutral-400">{emptyText}</p>}
        </div>
      ) : (
        <div key={view} className="scrollbar-thin mt-4 grid min-h-0 flex-1 auto-rows-min grid-cols-2 gap-3 overflow-y-auto pb-4 pr-1 xl:grid-cols-3">
          {shown.map((service) => (
            <ServiceTile
              key={service.uuid}
              service={service}
              quantity={onBill.get(service.uuid) ?? 0}
              showCategory={Boolean(term) && Boolean(service.category)}
              look={describe(service, currency)}
              onAdd={onAdd}
              onRemoveOne={onRemoveOne}
            />
          ))}
          {term && matches.length === 0 && <p className="col-span-full py-10 text-center text-sm text-neutral-400">Nothing on the menu matches “{query.trim()}”.</p>}
          {!term && flat && services.length === 0 && <p className="col-span-full py-10 text-center text-sm text-neutral-400">{emptyText}</p>}
        </div>
      )}
    </div>
  )
}

/** A category's picture from the admin (or the placeholder until one is added), its name, size and starting price. */
function CategoryTile({ category, onBill, from, noun, currency, onOpen }) {
  const [failed, setFailed] = useState(false)
  const photo = failed ? null : category.photo
  const count = category.services.length

  return (
    <button
      type="button"
      onClick={onOpen}
      className={`group relative flex flex-col overflow-hidden rounded-2xl border bg-white text-left transition hover:shadow-soft-lg ${
        onBill > 0 ? 'border-primary ring-2 ring-primary/30' : 'border-neutral-200 hover:border-primary/40'
      }`}
    >
      {/* Square, like the salon's category posters — their titles sit at the very top and would be cropped by a wider tile. */}
      <div className="relative aspect-square w-full overflow-hidden bg-gradient-to-br from-primary-tint via-white to-brand-blush">
        {photo ? (
          <img src={photo} alt="" draggable="false" onError={() => setFailed(true)} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
        ) : (
          <div className="flex h-full items-center justify-center">
            <Sparkles size={34} strokeWidth={1.3} className="text-primary/60" />
          </div>
        )}
        {onBill > 0 && (
          <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-white shadow">
            <Check size={12} strokeWidth={3} /> {onBill} on the bill
          </span>
        )}
        <span className="absolute bottom-2 right-2 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-semibold text-neutral-700 shadow-sm">
          {count} {noun}
          {count === 1 ? '' : 's'}
        </span>
      </div>
      <div className="px-3.5 py-3">
        <p className="text-[15px] font-semibold leading-snug text-neutral-900">{category.name}</p>
        {Number.isFinite(from) && from > 0 && (
          <p className="mt-0.5 text-xs text-neutral-500">
            from <span className="font-semibold text-primary-text">{formatMoney(from, currency)}</span>
          </p>
        )}
      </div>
    </button>
  )
}

/**
 * One service. Tapping the tile puts one more of it on the bill; once it is
 * there the tile shows how many, with a − beside the count to take one back.
 * (The − sits next to the tile, not inside it — a button can't hold a button.)
 */
function ServiceTile({ service, quantity, showCategory, look, onAdd, onRemoveOne }) {
  const selected = quantity > 0

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => onAdd(service)}
        className={`flex min-h-[112px] w-full flex-col justify-between rounded-2xl border p-4 text-left transition ${
          selected ? 'border-primary bg-primary-tint ring-2 ring-primary/30' : 'border-neutral-200 bg-white hover:border-primary/40 hover:shadow-soft'
        }`}
        aria-label={selected ? `Add another ${service.name} (${quantity} on the bill)` : `Add ${service.name}`}
      >
        <div className={selected ? 'pr-20' : ''}>
          {showCategory && <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-400">{service.category}</p>}
          <p className="mt-0.5 font-semibold leading-snug text-neutral-900">{service.name}</p>
        </div>
        {/* A long price (a range) goes under the time rather than breaking in two. */}
        <div className="mt-3 flex flex-wrap items-end justify-between gap-x-2 gap-y-1">
          <span className="flex items-center gap-1 text-xs whitespace-nowrap text-neutral-500">{look.meta}</span>
          <span className="ml-auto whitespace-nowrap text-right">
            {look.wasPrice && <span className="block text-[11px] text-neutral-400 line-through">{look.wasPrice}</span>}
            <span className="font-bold text-primary-text">{look.price}</span>
          </span>
        </div>
      </button>
      {selected && (
        <span className="absolute right-2.5 top-2.5 flex items-center rounded-full bg-primary text-white shadow">
          <button
            type="button"
            onClick={() => onRemoveOne(service)}
            className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-primary-hover"
            aria-label={quantity > 1 ? `One fewer ${service.name}` : `Take ${service.name} off the bill`}
          >
            <Minus size={14} strokeWidth={3} />
          </button>
          <span className="min-w-[1.75rem] pr-2 text-center text-sm font-bold tabular-nums" aria-live="polite">
            ×{quantity}
          </span>
        </span>
      )}
    </div>
  )
}
