import { motion } from 'framer-motion'
import { Container, Grid, Slider, SLIDER_4UP_ITEM_CLASS, Button, SectionHeader, Skeleton, EmptyState } from '@/components/ui'
import { TeamCard } from './TeamCard'
import { fadeInUp, staggerContainer } from '@/animations/variants'
import { usePublicStaff } from '@/hooks/usePublicContent'

/**
 * "Our Team" section — eyebrow/heading/description + a "View All Team" CTA,
 * then a responsive, horizontally-scrolling Slider of TeamCard.
 *
 * Its own `/public/staff` fetch rather than `useHomeContent().team` — that
 * payload is capped to a handful of items (admin-configurable, defaults to
 * 6), so with more staff than that some never appeared here at all. This
 * always returns every active/on-leave staff member.
 */
export function Team() {
  const { data: rawItems, isLoading } = usePublicStaff({})
  const items = rawItems ?? []

  return (
    <section id="team" className="scroll-mt-24 bg-background-alt py-24">
      <Container>
        <SectionHeader
          eyebrow="Our Team"
          title="Our Expert Team"
          description="Our team of professionals is here to take care of you"
        >
          <motion.div variants={fadeInUp} className="mt-6">
            <Button variant="secondary" size="sm">
              View All Team
            </Button>
          </motion.div>
        </SectionHeader>

        {isLoading && items.length === 0 ? (
          <Grid cols={4} gap="lg">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="aspect-square w-full" />
            ))}
          </Grid>
        ) : items.length === 0 ? (
          <EmptyState title="Meet the team soon" description="Team profiles are being updated." />
        ) : (
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.1 }}
            variants={staggerContainer}
          >
            <Slider gap="lg" itemClassName={SLIDER_4UP_ITEM_CLASS} ariaLabel="Our team">
              {items.map((member) => (
                <motion.div key={member.uuid} variants={fadeInUp}>
                  <TeamCard member={member} />
                </motion.div>
              ))}
            </Slider>
          </motion.div>
        )}
      </Container>
    </section>
  )
}
