import { responsiveImage } from '@/utils/responsiveImage'
import { memo, useState } from 'react'
import { Link } from 'react-router-dom'
import { SearchX } from 'lucide-react'
import { Container, EmptyState } from '@/components/ui'
import { ROUTES } from '@/constants/routes'
import { useShowPrices } from '@/hooks/useShowPrices'
import { serviceArt } from '@/utils/serviceArt'

/**
 * One service: its picture (the one uploaded in the admin panel; the brand
 * illustration for its category until there is one, so a row never has a hole)
 * with its name underneath. Tapping it opens the booking form with the service
 * already chosen. The price shows under the name only when the salon has
 * chosen to show prices (Website Settings).
 */
const ServiceTile = memo(function ServiceTile({ service, categoryLabel, showPrices }) {
  const [broken, setBroken] = useState(false)
  const src = broken ? serviceArt({ name: service.name, category: categoryLabel }) : serviceArt({ name: service.name, category: categoryLabel, image_url: service.imageUrl })

  return (
    <Link to={`${ROUTES.BOOK}?service=${service.uuid}`} className="group block focus-visible:outline-primary focus-visible:outline-2 focus-visible:outline-offset-4">
      <div className="bg-primary-tint shadow-soft group-hover:shadow-soft-lg aspect-square overflow-hidden rounded-lg transition-shadow duration-300">
        <img
          {...responsiveImage(src)}
          alt={service.name}
          loading="lazy"
          width={400}
          height={400}
          // An uploaded picture that fails to load falls back to the brand art instead of a broken icon.
          onError={() => setBroken(true)}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      </div>
      <p className="mt-3 line-clamp-2 text-center text-[15px] leading-snug font-medium text-black">{service.name}</p>
      {showPrices && service.price && <p className="text-primary-text mt-1 text-center text-sm font-semibold">{service.price}</p>}
      {showPrices && service.options?.length > 0 && (
        <ul className="mt-1.5 space-y-0.5 text-center text-xs text-neutral-500">
          {service.options.map((option) => (
            <li key={option.name}>
              {option.name} · <span className="font-medium text-neutral-700">{option.price}</span>
            </li>
          ))}
        </ul>
      )}
      {showPrices && service.note && <p className="mt-0.5 text-center text-xs text-neutral-500">{service.note}</p>}
    </Link>
  )
})

/**
 * The services menu, category by category: a heading, then the category's
 * services as a grid of picture tiles — four to a row on a desktop screen
 * (three on a tablet, two on a phone).
 * @param {{id:string, label:string, services:{uuid:string, name:string, description:string, price:string, imageUrl:string|null}[]}[]} categories
 * @param {string} [query] free-text filter matched against each service's name/description; categories with no matches are hidden
 */
export function ServiceGrid({ categories, query = '' }) {
  const showPrices = useShowPrices()
  const normalizedQuery = query.trim().toLowerCase()

  const filteredCategories = normalizedQuery
    ? categories
        .map((category) => ({
          ...category,
          services: category.services.filter((service) => service.name.toLowerCase().includes(normalizedQuery) || service.description.toLowerCase().includes(normalizedQuery)),
        }))
        .filter((category) => category.services.length > 0)
    : categories

  return (
    <section className="bg-background-alt pt-12 pb-24">
      <Container>
        {filteredCategories.length === 0 ? (
          <EmptyState icon={SearchX} title="No services found" description="Try a different search term." />
        ) : (
          <div className="flex flex-col gap-16">
            {filteredCategories.map((category) => (
              <div key={category.id}>
                <h2 className="border-b border-neutral-200 pb-3 text-xl font-semibold tracking-wide uppercase">{category.label}</h2>
                {category.description && <p className="mt-3 max-w-2xl text-sm text-neutral-500">{category.description}</p>}

                {category.services.length === 0 && <p className="mt-8 text-sm text-neutral-500">New services are coming soon.</p>}

                <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4">
                  {category.services.map((service) => (
                    <li key={service.uuid}>
                      <ServiceTile service={service} categoryLabel={category.label} showPrices={showPrices} />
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
