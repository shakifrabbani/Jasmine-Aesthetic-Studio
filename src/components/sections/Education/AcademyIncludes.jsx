import { motion } from 'framer-motion'
import { Container, Grid, SectionHeader } from '@/components/ui'
import { fadeInUp, staggerContainer } from '@/animations/variants'
import { ACADEMY_INCLUDES } from '@/data/academy'

/**
 * "More Than Just Classes" section — numbered (01–06) benefit grid, styled
 * like a syllabus checklist rather than the usual icon-badge card.
 */
export function AcademyIncludes() {
  return (
    <section className="bg-white pb-24">
      <Container>
        <SectionHeader eyebrow="Every Course Includes" title="More Than Just Classes" />

        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.1 }}
          variants={staggerContainer}
        >
          <Grid cols={3} gap="lg">
            {ACADEMY_INCLUDES.map((item, index) => (
              <motion.div
                key={item.title}
                variants={fadeInUp}
                className="rounded-lg border border-neutral-200 p-6"
              >
                <span className="text-3xl font-bold text-neutral-200">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <h3 className="mt-4 text-base font-semibold tracking-wide uppercase">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm text-neutral-500">{item.description}</p>
              </motion.div>
            ))}
          </Grid>
        </motion.div>
      </Container>
    </section>
  )
}
