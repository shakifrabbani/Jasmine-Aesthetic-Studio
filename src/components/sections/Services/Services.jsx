import { motion } from 'framer-motion'
import { Container, Grid, Slider, SLIDER_4UP_ITEM_CLASS, Button, SectionHeader, Skeleton, EmptyState } from '@/components/ui'
import { ServiceCard } from './ServiceCard'
import { fadeInUp, staggerContainer } from '@/animations/variants'
import { useHomeContent } from '@/providers/HomeContentContext'
import { excludeMaleServices } from '@/utils/excludeMaleServices'
import { ROUTES } from '@/constants/routes'

const DEALS_CATEGORY = 'Deals & Packages'

/**
 * "Our Services" section — eyebrow/heading/description, then a responsive
 * grid of ServiceCard, both revealed on scroll via Framer Motion. The
 * Female/Male/Deals/Promotions/Education category picker lives in the
 * Navbar's "Services" mega menu instead (see NavMegaMenu + data/megaMenu.js).
 */
export function Services() {
  const { data, isLoading } = useHomeContent()
  const section = data?.services
  const items = excludeMaleServices(section?.items).filter((s) => s.category !== DEALS_CATEGORY)
  const currency = data?.contact?.currency

  if (section && section.is_active === false) return null

  return (
    <section id="services" className="bg-background scroll-mt-24 py-24">
      <Container>
        <SectionHeader
          eyebrow="Our Services"
          title={section?.title || 'Premium Services'}
          description={section?.description || 'Pamper yourself with our wide range of premium salon services'}
        >
          <motion.div variants={fadeInUp} className="mt-6">
            <Button to={ROUTES.SERVICES} variant="secondary" size="sm">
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
        ) : items.length === 0 ? (
          <EmptyState title="Services are being updated" description="Please check back soon." />
        ) : (
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.1 }}
            variants={staggerContainer}
          >
            <Slider gap="lg" itemClassName={SLIDER_4UP_ITEM_CLASS} ariaLabel="Our services">
              {items.map((service) => (
                <motion.div key={service.uuid} variants={fadeInUp}>
                  <ServiceCard service={service} currency={currency} />
                </motion.div>
              ))}
            </Slider>
          </motion.div>
        )}
      </Container>
    </section>
  )
}
