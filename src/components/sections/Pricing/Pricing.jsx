import { motion } from 'framer-motion'
import { Container, Grid, SectionHeader, Skeleton, EmptyState } from '@/components/ui'
import { PricingCard } from './PricingCard'
import { fadeInUp, staggerContainer } from '@/animations/variants'
import { useHomeContent } from '@/providers/HomeContentContext'

/**
 * Pricing section — eyebrow/heading/description, then a responsive grid of
 * PricingCard. The featured (most popular) card is visually elevated so the
 * plans read as a comparison at a glance.
 */
export function Pricing() {
  const { data, isLoading } = useHomeContent()
  const section = data?.pricing
  const items = section?.items ?? []
  const currency = data?.contact?.currency

  if (section && section.is_active === false) return null

  return (
    <section id="pricing" className="scroll-mt-24 bg-background-alt py-24">
      <Container>
        <SectionHeader
          eyebrow="Pricing Plans"
          title={section?.title || 'Choose Your Perfect Plan'}
          description={section?.description || 'Flexible membership plans designed around how often you pamper yourself'}
        />

        {isLoading && items.length === 0 ? (
          <Grid cols={3} gap="lg">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-96 w-full" />
            ))}
          </Grid>
        ) : items.length === 0 ? (
          <EmptyState title="Plans coming soon" description="Membership plans are being updated." />
        ) : (
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.1 }}
            variants={staggerContainer}
          >
            <Grid cols={3} gap="lg">
              {items.map((plan) => (
                <motion.div key={plan.uuid} variants={fadeInUp}>
                  <PricingCard plan={plan} currency={currency} />
                </motion.div>
              ))}
            </Grid>
          </motion.div>
        )}
      </Container>
    </section>
  )
}
