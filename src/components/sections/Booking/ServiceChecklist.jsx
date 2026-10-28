import { useMemo, useState } from 'react'
import { Check } from 'lucide-react'
import { ServicesSearchBar } from '@/components/common/ServicesSearchBar'
import { Skeleton } from '@/components/ui'
import { useShowPrices } from '@/hooks/useShowPrices'
import { groupServicesByCategory } from '@/utils/groupServicesByCategory'

const DEALS_CATEGORY = 'Deals & Packages'

function CheckableRow({ service, checked, onToggle, isDeal }) {
  const showPrices = useShowPrices()

  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-md px-1 py-1.5 hover:bg-neutral-50">
      <span className="flex items-center gap-3">
        <span className="relative inline-flex shrink-0">
          <input
            type="checkbox"
            checked={checked}
            onChange={() =>
              onToggle({
                id: service.uuid,
                label: service.name,
                price: service.price,
                priceValue: service.priceValue,
                isDeal,
              })
            }
            className="peer checked:border-primary checked:bg-primary focus-visible:outline-primary h-5 w-5 cursor-pointer appearance-none rounded-md border border-neutral-300 bg-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
          />
          <Check
            size={14}
            strokeWidth={3}
            className="pointer-events-none absolute inset-0 m-auto text-black opacity-0 peer-checked:opacity-100"
          />
        </span>
        <span className="text-sm text-black">{service.name}</span>
      </span>
      {showPrices && <span className="shrink-0 text-sm text-neutral-500">{service.price}</span>}
    </label>
  )
}

function CategoryList({ categories, selectedIds, onToggle, emptyMessage, isDeal }) {
  if (categories.length === 0) {
    return <p className="py-6 text-center text-sm text-neutral-400">{emptyMessage}</p>
  }
  return categories.map((category) => (
    <div key={category.id} className="mb-4 last:mb-0">
      <p className="text-xs font-medium tracking-wide text-neutral-400 uppercase">{category.label}</p>
      <div className="mt-2 flex flex-col gap-1">
        {category.services.map((service) => (
          <CheckableRow
            key={service.uuid}
            service={service}
            checked={selectedIds.has(service.uuid)}
            onToggle={onToggle}
            isDeal={isDeal}
          />
        ))}
      </div>
    </div>
  ))
}

/**
 * Searchable, checkbox-driven service picker for the booking form
 * (src/pages/Book.jsx) — backed by the real service catalogue (not the old
 * static price guide). Services and deals are genuinely two separate lists
 * (own scroll box each), not merged into one — a deal is a different kind
 * of thing from a regular service, matching how the rest of the site keeps
 * them apart (the Services & Price Guide page excludes deals entirely;
 * Deals & Packages has its own page). Controlled (not react-hook-form's
 * uncontrolled register-array pattern) because the "Your Selection" summary
 * needs to read and remove individual picks from outside this component.
 * `services`/`isLoading`/`currency` are lifted to BookingForm (not fetched
 * here) since it also needs the same list to resolve a service pre-selected
 * via `?service=` — one fetch, not two.
 * @param {Set<string>} selectedIds real service uuids
 * @param {(item: {id:string, label:string, price:string, priceValue:number, isDeal:boolean}) => void} onToggle
 *   isDeal tells BookingForm whether to keep offering an artist choice —
 *   deals aren't tied to one specialist, so it hides once any deal is picked.
 * @param {object[]} services
 * @param {boolean} isLoading
 * @param {string} [currency]
 */
export function ServiceChecklist({ selectedIds, onToggle, services, isLoading, currency }) {
  const [query, setQuery] = useState('')
  const normalizedQuery = query.trim().toLowerCase()

  const { serviceCategories, dealCategories } = useMemo(() => {
    const all = services ?? []
    const matches = (name) => !normalizedQuery || name.toLowerCase().includes(normalizedQuery)

    const filterCategories = (list) =>
      groupServicesByCategory(list, currency)
        .map((category) => ({ ...category, services: category.services.filter((s) => matches(s.name)) }))
        .filter((category) => category.services.length > 0)

    return {
      serviceCategories: filterCategories(all.filter((s) => s.category !== DEALS_CATEGORY)),
      dealCategories: filterCategories(all.filter((s) => s.category === DEALS_CATEGORY)),
    }
  }, [services, currency, normalizedQuery])

  return (
    <div className="flex flex-col gap-4">
      <ServicesSearchBar value={query} onChange={setQuery} placeholder="Search services…" />

      <div>
        <p className="mb-2 text-xs font-semibold tracking-wide text-black uppercase">Services</p>
        <div className="max-h-96 overflow-y-auto rounded-lg border border-neutral-200 p-4">
          {isLoading ? (
            <div className="flex flex-col gap-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-8 w-full" />
              ))}
            </div>
          ) : (
            <CategoryList categories={serviceCategories} selectedIds={selectedIds} onToggle={onToggle} emptyMessage="No services found." isDeal={false} />
          )}
        </div>
      </div>

      <div>
        <p className="mb-2 text-xs font-semibold tracking-wide text-black uppercase">Deals &amp; Packages</p>
        <div className="max-h-60 overflow-y-auto rounded-lg border border-neutral-200 p-4">
          {isLoading ? (
            <div className="flex flex-col gap-2">
              {Array.from({ length: 2 }).map((_, i) => (
                <Skeleton key={i} className="h-8 w-full" />
              ))}
            </div>
          ) : (
            <CategoryList categories={dealCategories} selectedIds={selectedIds} onToggle={onToggle} emptyMessage="No deals found." isDeal={true} />
          )}
        </div>
      </div>
    </div>
  )
}
