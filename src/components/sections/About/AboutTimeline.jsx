import { motion } from 'framer-motion'
import { Container, SectionHeader } from '@/components/ui'
import { cn } from '@/utils/cn'

// Milestones stay deliberately close to what the salon has actually said
// about itself (its first-anniversary artwork) — edit here as it grows.
const MILESTONES = [
  {
    year: 'Day 1',
    title: 'Jasmine Aesthetic Studio Opens',
    description: 'Jasmine Aesthetic Studio opens its doors — manicures, pedicures, gel and nail art done properly, in a clean, friendly space.',
  },
  {
    year: 'Month 3',
    title: 'Extensions & Nail Art Studio',
    description: 'Acrylic, polygel and soft-gel extensions join the menu, with hand-painted art by our in-house artists.',
  },
  {
    year: 'Month 8',
    title: 'More Branches',
    description: 'Demand grows, so we open more branches — same menu, same standards, closer to you.',
  },
  {
    year: 'Year 1',
    title: "We're Turning 1",
    description: 'Thousands of happy hands and feet later, we celebrate our first anniversary with you.',
  },
]

function TimelineItem({ milestone, isRight }) {
  return (
    <div className="relative flex md:justify-center">
      <span className="bg-primary absolute top-1.5 left-4 h-3 w-3 -translate-x-1/2 rounded-full md:left-1/2" />

      <motion.div
        initial={{ opacity: 0, x: isRight ? 24 : -24 }}
        whileInView={{ opacity: 1, x: 0 }}
        viewport={{ once: true, amount: 0.1 }}
        transition={{ duration: 0.4 }}
        className={cn(
          'shadow-soft ml-10 w-full rounded-lg bg-white border border-border p-6 md:ml-0 md:w-[calc(50%-2rem)]',
          // margin-left:auto pushes an element to the right side of its row
          // (and vice versa) — isRight needs ml-auto, not mr-auto.
          isRight ? 'md:ml-auto md:pl-8' : 'md:mr-auto md:pr-8 md:text-right',
        )}
      >
        <span className="text-primary-text text-sm font-semibold tracking-wide">
          {milestone.year}
        </span>
        <h3 className="font-display text-primary-text font-semibold tracking-[0.04em] mt-1 text-lg">{milestone.title}</h3>
        <p className="mt-2 text-sm text-neutral-500">{milestone.description}</p>
      </motion.div>
    </div>
  )
}

/**
 * Company milestone timeline — alternating left/right cards around a
 * center line on desktop, single-column left-aligned on mobile.
 */
export function AboutTimeline() {
  return (
    <section className="bg-background-alt py-24">
      <Container>
        <SectionHeader eyebrow="Our Journey" title="Milestones Along the Way" />

        <div className="relative mx-auto max-w-3xl">
          <div className="absolute top-0 left-4 h-full w-px bg-neutral-200 md:left-1/2 md:-translate-x-1/2" />

          <div className="flex flex-col gap-10">
            {MILESTONES.map((milestone, index) => (
              <TimelineItem key={milestone.year} milestone={milestone} isRight={index % 2 === 1} />
            ))}
          </div>
        </div>
      </Container>
    </section>
  )
}
