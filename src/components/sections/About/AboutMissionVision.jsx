import { motion } from 'framer-motion'
import { Target, Eye } from 'lucide-react'
import { Container, IconBadge } from '@/components/ui'
import { fadeInUp, staggerContainer } from '@/animations/variants'

const CARDS = [
  {
    icon: Target,
    title: 'Our Mission',
    description:
      'To deliver an unparalleled beauty experience by combining expert craftsmanship, premium products, and heartfelt care — helping every client look good and feel their absolute best.',
  },
  {
    icon: Eye,
    title: 'Our Vision',
    description:
      'To become the most trusted name in luxury beauty and wellness, setting the standard of excellence the industry looks up to.',
  },
]

export function AboutMissionVision() {
  return (
    <section className="bg-background py-24">
      <Container>
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.15 }}
          variants={staggerContainer}
          className="grid gap-8 md:grid-cols-2"
        >
          {CARDS.map(({ icon: Icon, title, description }) => (
            <motion.div
              key={title}
              variants={fadeInUp}
              className="shadow-soft rounded-lg bg-white border border-border p-10"
            >
              <IconBadge icon={Icon} size="md" strokeWidth={1.5} />
              <h2 className="mt-6 text-2xl font-semibold">{title}</h2>
              <p className="mt-3 text-neutral-500">{description}</p>
            </motion.div>
          ))}
        </motion.div>
      </Container>
    </section>
  )
}
