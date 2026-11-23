import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { PageHero } from '@/components/common/PageHero'
import { ServicesSearchBar } from '@/components/common/ServicesSearchBar'
import { ServiceGrid } from '@/components/common/ServiceGrid'
import { Container, Skeleton, EmptyState } from '@/components/ui'
import { Seo } from '@/components/seo'
import { usePublicCategories, usePublicServices, useWebsiteSettings } from '@/hooks/usePublicContent'
import { groupServicesByCategory, withEmptyCategories } from '@/utils/groupServicesByCategory'
import { excludeMaleServices } from '@/utils/excludeMaleServices'
import { useShowPrices } from '@/hooks/useShowPrices'
import heroImg from '@/assets/images/nails/gel.webp'

const DEALS_CATEGORY = 'Deals & Packages'

export default function Services() {
  // ?q= lets the navbar search deep-link straight into a filtered menu.
  const [searchParams] = useSearchParams()
  const [query, setQuery] = useState(() => searchParams.get('q') ?? '')

  // Not `gender: 'female'` — that is a server-side match, so it hid every
  // service with no gender set (the salon's whole imported menu). Male-tagged
  // leftovers are dropped here, the same as in the booking form and the till.
  const { data: services, isLoading } = usePublicServices()
  const { data: settings } = useWebsiteSettings()
  // The categories come in the salon's own menu order (Catalogue → Categories), as at the till.
  const { data: menuCategories } = usePublicCategories()
  // The salon may choose not to show prices on the website (Website Settings).
  const showPrices = useShowPrices()
  const categories = useMemo(
    () =>
      withEmptyCategories(
        groupServicesByCategory(
          excludeMaleServices(services).filter((s) => s.category !== DEALS_CATEGORY),
          settings?.currency,
          (menuCategories ?? []).map((c) => c.name),
        ),
        menuCategories ?? [],
        [DEALS_CATEGORY],
      ),
    [services, settings?.currency, menuCategories],
  )

  return (
    <>
      <Seo
        title={showPrices ? 'Services & Price Guide' : 'Our Services'}
        description={
          showPrices
            ? 'The full Jasmine Aesthetic Studio menu — manicures, pedicures, gel, extensions, nail art and add-ons, each with its price in PKR.'
            : 'The full Jasmine Aesthetic Studio menu — manicures, pedicures, gel, extensions, nail art and add-ons. Book online and we quote at your appointment.'
        }
        path="/services"
      />
      <PageHero
        title={showPrices ? 'Services & Price Guide' : 'Our Services'}
        description={
          showPrices
            ? 'Manicures, pedicures, gel, extensions and nail art — every service with its price. Custom art is quoted at your appointment.'
            : 'Manicures, pedicures, gel, extensions and nail art — everything we offer. Prices are quoted at your appointment.'
        }
        image={heroImg}
        imageAlt="Gel nails at Jasmine Aesthetic Studio"
      />

      <div className="bg-white pt-16">
        <Container className="flex flex-col items-center gap-6">
          <div className="w-full max-w-xl">
            <ServicesSearchBar value={query} onChange={setQuery} placeholder="Search services..." />
          </div>
        </Container>
      </div>

      {isLoading ? (
        <Container className="grid gap-x-16 gap-y-14 py-12 pb-24 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-64 w-full" />
          ))}
        </Container>
      ) : categories.length === 0 ? (
        <Container className="pt-12 pb-24">
          <EmptyState title="Menu is being updated" description="Please check back soon." />
        </Container>
      ) : (
        <ServiceGrid categories={categories} query={query} />
      )}
    </>
  )
}
