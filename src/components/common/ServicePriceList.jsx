import { SearchX } from 'lucide-react'
import { Container, EmptyState } from '@/components/ui'
import { useShowPrices } from '@/hooks/useShowPrices'

/**
 * Categorized, priced service menu — two columns of categories on desktop,
 * each listing services with a name, short description, and a pre-formatted
 * price string (so each page controls its own currency/format, e.g.
 * "From $35" vs "Rs. 3,000").
 * @param {{id:string, label:string, services:{name:string, description:string, price:string}[]}[]} categories
 * @param {string} [query] free-text filter matched against each service's name/description; categories with no matches are hidden
 */
export function ServicePriceList({ categories, query = '' }) {
  const showPrices = useShowPrices()
  const normalizedQuery = query.trim().toLowerCase()

  const filteredCategories = normalizedQuery
    ? categories
        .map((category) => ({
          ...category,
          services: category.services.filter(
            (service) =>
              service.name.toLowerCase().includes(normalizedQuery) ||
              service.description.toLowerCase().includes(normalizedQuery),
          ),
        }))
        .filter((category) => category.services.length > 0)
    : categories

  return (
    <section className="bg-white pt-12 pb-24">
      <Container>
        {filteredCategories.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="No services found"
            description="Try a different search term."
          />
        ) : (
          <div className="grid gap-x-16 gap-y-14 lg:grid-cols-2">
            {filteredCategories.map((category, index) => (
              <div key={category.id}>
                <div className="flex items-baseline justify-between border-b border-neutral-200 pb-3">
                  <h2 className="text-xl font-semibold tracking-wide uppercase">
                    {category.label}
                  </h2>
                  <span className="text-xs text-neutral-400">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                </div>

                <ul className="mt-6 flex flex-col gap-6">
                  {category.services.map((service) => (
                    <li
                      key={service.name}
                      className="flex items-start justify-between gap-6 border-b border-neutral-100 pb-6 last:border-0 last:pb-0"
                    >
                      <div>
                        <p className="font-medium text-black">{service.name}</p>
                        <p className="mt-1 text-sm text-neutral-500">{service.description}</p>
                      </div>
                      {showPrices && (
                        <span className="text-primary-text shrink-0 font-semibold whitespace-nowrap">
                          {service.price}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </Container>
    </section>
  )
}
