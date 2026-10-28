import { motion } from 'framer-motion'
import { Container, Grid, Slider, SLIDER_4UP_ITEM_CLASS, Button, SectionHeader, Skeleton } from '@/components/ui'
import { ServiceCard } from '@/components/sections/Services/ServiceCard'
import { fadeInUp, staggerContainer } from '@/animations/variants'
import { usePublicServices, useWebsiteSettings } from '@/hooks/usePublicContent'
import { useShowPrices } from '@/hooks/useShowPrices'
import { excludeMaleServices } from '@/utils/excludeMaleServices'
import { ROUTES } from '@/constants/routes'

const DEALS_CATEGORY = 'Deals & Packages'

/**
 * "Deals & Packages" section — same card size and horizontal Slider as
 * Services (reuses ServiceCard directly), just scoped to the one category
 * Services itself excludes. Placed right above Services on the homepage.
 *
 * Deliberately its own `/public/services?category=…` fetch rather than
 * reading `useHomeContent().services` like every other homepage section —
 * that payload is capped to a handful of items (admin-configurable,
 * defaults to 6) sorted featured-first-then-alphabetically across *all*
 * ~180 services, so deals essentially never survive into that limited set.
 * Fetching this category directly always returns every deal that exists.
 *
 * Renders nothing when there are no active deals — an empty promotional
 * section between Hero and Services would look broken, unlike Services
 * itself which always has real content.
 */
export function DealsPackages() {
  const { data: rawDeals, isLoading } = usePublicServices({ category: DEALS_CATEGORY })
  const showPrices = useShowPrices()
  const { data: settings } = useWebsiteSettings()
  const items = excludeMaleServices(rawDeals)
  const currency = settings?.currency

  if (!isLoading && items.length === 0) return null

  return (
    <section id="deals" className="bg-background scroll-mt-24 pt-24 pb-12">
      <Container>
        <SectionHeader
          eyebrow="Deals & Packages"
          title="Exclusive Deals & Packages"
          description={showPrices ? 'Bundled treatments and limited-time offers, priced to give you more for less' : 'Bundled treatments and limited-time offers, giving you more for less'}
        >
          <motion.div variants={fadeInUp} className="mt-6">
            <Button to={ROUTES.DEALS} variant="secondary" size="sm">
              View More
            </Button>
          </motion.div>
        </SectionHeader>

        {isLoading && items.length === 0 ? (
          <Grid cols={4} gap="lg">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="aspect-3/4 w-full" />
            ))}
          </Grid>
        ) : (
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.1 }}
            variants={staggerContainer}
          >
            <Slider gap="lg" itemClassName={SLIDER_4UP_ITEM_CLASS} ariaLabel="Deals and packages">
              {items.map((deal) => (
                <motion.div key={deal.uuid} variants={fadeInUp}>
                  <ServiceCard service={deal} currency={currency} />
                </motion.div>
              ))}
            </Slider>
          </motion.div>
        )}
      </Container>
    </section>
  )
}
