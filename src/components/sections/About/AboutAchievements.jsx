import { memo } from 'react'
import { motion } from 'framer-motion'
import { Trophy, Users, Star, Heart } from 'lucide-react'
import { Container, Grid, SectionHeader, StatCounter, IconBadge } from '@/components/ui'
import { fadeInUp, staggerContainer } from '@/animations/variants'

const ACHIEVEMENTS = [
  {
    icon: Trophy,
    value: 10,
    suffix: '+',
    label: 'Industry Awards',
    description: 'Recognized for excellence in service and innovation.',
  },
  {
    icon: Users,
    value: 5000,
    suffix: '+',
    label: 'Happy Clients',
    description: 'Trusted by thousands across the city, and growing.',
  },
  {
    icon: Star,
    value: 4.9,
    decimals: 1,
    suffix: '/5',
    label: 'Average Rating',
    description: 'Consistently rated for quality and client care.',
  },
  {
    icon: Heart,
    value: 98,
    suffix: '%',
    label: 'Client Retention',
    description: "Clients keep coming back — that's our real report card.",
  },
]

// This section's own card — not shared with WhyChooseUsCard (that one
// switched to a CMS-driven icon+title+description shape; these achievement
// numbers stay fixed editorial copy, so it kept the animated-counter shape
// the two used to share).
const AchievementCard = memo(function AchievementCard({ icon: Icon, value, suffix, decimals, label, description }) {
  return (
    <motion.div
      whileHover={{ y: -6 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className="shadow-soft hover:shadow-soft-lg relative overflow-hidden rounded-lg bg-white border border-border p-8 text-center transition-shadow duration-300"
    >
      <Icon aria-hidden="true" strokeWidth={1} size={110} className="text-primary/5 absolute -top-4 -right-4" />
      <IconBadge icon={Icon} size="lg" strokeWidth={1.5} className="relative z-10 mx-auto" />
      <div className="text-primary-text relative z-10 mt-5">
        <StatCounter value={value} suffix={suffix} decimals={decimals} label={label} />
      </div>
      <p className="relative z-10 mt-2 text-sm text-neutral-500">{description}</p>
    </motion.div>
  )
})

/** Achievements grid — fixed editorial stats, not CMS-managed. */
export function AboutAchievements() {
  return (
    <section className="bg-background py-24">
      <Container>
        <SectionHeader eyebrow="Our Achievements" title="Numbers That Speak" />

        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.1 }}
          variants={staggerContainer}
        >
          <Grid cols={4} gap="lg">
            {ACHIEVEMENTS.map((achievement) => (
              <motion.div key={achievement.label} variants={fadeInUp}>
                <AchievementCard {...achievement} />
              </motion.div>
            ))}
          </Grid>
        </motion.div>
      </Container>
    </section>
  )
}
