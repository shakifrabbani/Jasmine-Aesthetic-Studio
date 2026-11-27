import { motion } from 'framer-motion'
import { Container, Grid, SectionHeader } from '@/components/ui'
import { WhyChooseUsCard } from '@/components/sections/WhyChooseUs/WhyChooseUsCard'
import { fadeInUp, staggerContainer } from '@/animations/variants'
import { useAboutPageContent } from '@/hooks/usePublicContent'

/**
 * "Features" grid for the About page — the CMS-managed list distinct from
 * the fixed Mission/Vision cards below it. Reuses WhyChooseUsCard since it's
 * the same icon+title+description shape. Renders nothing if the admin
 * hasn't added any yet.
 */
export function AboutFeatures() {
  const { data } = useAboutPageContent()
  const features = data?.features ?? []

  if (features.length === 0) return null

  return (
    <section className="bg-background-alt py-24">
      <Container>
        <SectionHeader eyebrow="What Sets Us Apart" title="Our Features" />

        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.1 }}
          variants={staggerContainer}
        >
          <Grid cols={3} gap="lg">
            {features.map((feature) => (
              <motion.div key={feature.uuid} variants={fadeInUp}>
                <WhyChooseUsCard {...feature} />
              </motion.div>
            ))}
          </Grid>
        </motion.div>
      </Container>
    </section>
  )
}
