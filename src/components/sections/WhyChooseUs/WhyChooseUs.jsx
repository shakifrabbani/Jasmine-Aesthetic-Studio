import { motion } from 'framer-motion'
import { Container, Grid, SectionHeader, Skeleton } from '@/components/ui'
import { WhyChooseUsCard } from './WhyChooseUsCard'
import { fadeInUp, staggerContainer } from '@/animations/variants'
import { useHomeContent } from '@/providers/HomeContentContext'

const FALLBACK_REASONS = [
  { uuid: 'f1', icon: 'award', title: 'Certified Nail Artists', description: 'Trained technicians who keep up with every new technique and trend.' },
  { uuid: 'f2', icon: 'sparkles', title: 'Premium Gel & Acrylics', description: 'Salon-grade, long-wear brands that are kind to your natural nails.' },
  { uuid: 'f3', icon: 'heart', title: 'Designs Made For You', description: 'From a clean nude to full custom art — tell us the vibe, we create it.' },
  { uuid: 'f4', icon: 'shield-check', title: 'Sterilised Tools, Always', description: 'Hospital-grade sterilisation and fresh files for every single client.' },
]

/**
 * "Why Choose Us" section — eyebrow/heading/description, then a responsive
 * grid of WhyChooseUsCard.
 */
export function WhyChooseUs() {
  const { data, isLoading } = useHomeContent()
  const apiReasons = data?.why_choose_us ?? []
  const showSkeleton = isLoading && apiReasons.length === 0
  const reasons = apiReasons.length > 0 ? apiReasons : FALLBACK_REASONS

  return (
    <section className="bg-background py-24">
      <Container>
        <SectionHeader
          eyebrow="Why Choose Us"
          title="The Trending Difference"
          description="Why our clients keep coming back for their next set"
        />

        {showSkeleton ? (
          <Grid cols={4} gap="lg">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-52 w-full" />
            ))}
          </Grid>
        ) : (
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.1 }}
            variants={staggerContainer}
          >
            <Grid cols={4} gap="lg">
              {reasons.map((reason) => (
                <motion.div key={reason.uuid} variants={fadeInUp}>
                  <WhyChooseUsCard {...reason} />
                </motion.div>
              ))}
            </Grid>
          </motion.div>
        )}
      </Container>
    </section>
  )
}
