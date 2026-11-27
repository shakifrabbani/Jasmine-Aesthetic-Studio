import { PageHero } from '@/components/common/PageHero'
import { DealCard } from '@/components/common/DealCard'
import { Container, Grid, Skeleton, EmptyState } from '@/components/ui'
import { Seo } from '@/components/seo'
import { usePublicServices, useWebsiteSettings } from '@/hooks/usePublicContent'
import { useShowPrices } from '@/hooks/useShowPrices'
import heroImg from '@/assets/images/nails/promo.webp'

const DEALS_CATEGORY = 'Deals & Packages'

export default function Deals() {
  const { data: services, isLoading } = usePublicServices({ category: DEALS_CATEGORY })
  const { data: settings } = useWebsiteSettings()
  const showPrices = useShowPrices()
  const deals = services ?? []

  return (
    <>
      <Seo
        title="Deals & Packages"
        description={
          showPrices
            ? "Mani-pedi combos, bridal nail packages and seasonal deals at Jasmine Aesthetic Studio — bundled services at one flat price."
            : "Mani-pedi combos, bridal nail packages and seasonal deals at Jasmine Aesthetic Studio — bundled services, quoted at your appointment."
        }
        path="/deals"
      />
      <PageHero
        eyebrow="Limited Time"
        title="Deals & Packages"
        description="Mani-pedi combos, bridal packages and seasonal deals at every branch. Book directly online — subject to availability."
        image={heroImg}
        imageAlt="A featured nail deal at Jasmine Aesthetic Studio"
      />

      <section className="bg-background-alt py-24">
        <Container>
          {isLoading ? (
            <Grid cols={3} gap="lg">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="aspect-3/4 w-full" />
              ))}
            </Grid>
          ) : deals.length === 0 ? (
            <EmptyState title="No deals right now" description="Please check back soon." />
          ) : (
            <Grid cols={3} gap="lg">
              {deals.map((deal) => (
                <DealCard key={deal.uuid} service={deal} currency={settings?.currency} />
              ))}
            </Grid>
          )}
        </Container>
      </section>
    </>
  )
}
