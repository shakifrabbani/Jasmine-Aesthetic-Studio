import { motion } from 'framer-motion'
import { Container } from '@/components/ui'
import { AcademyCourseCard } from './AcademyCourseCard'
import { fadeInUp, staggerContainer } from '@/animations/variants'
import { ACADEMY_COURSES } from '@/data/academy'

/**
 * "Programmes & Enrolment" section — left-aligned eyebrow/heading (unlike
 * the site-wide SectionHeader, which centers), then the course cards.
 */
export function AcademyCourses() {
  return (
    <section className="bg-background-alt py-24">
      <Container>
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.15 }}
          variants={staggerContainer}
          className="mb-14 max-w-2xl"
        >
          <motion.span
            variants={fadeInUp}
            className="text-primary-text text-xs font-semibold tracking-[0.2em] uppercase"
          >
            Courses
          </motion.span>
          <motion.h2 variants={fadeInUp} className="font-display mt-2 text-4xl font-semibold xl:text-5xl">
            Programmes & Enrolment
          </motion.h2>
          <motion.p variants={fadeInUp} className="mt-3 text-neutral-500">
            Small cohorts, real models and a curriculum built around employability. Enrol via
            WhatsApp and our academy team will guide you.
          </motion.p>
        </motion.div>

        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.1 }}
          variants={staggerContainer}
          className="grid gap-8 lg:grid-cols-2"
        >
          {ACADEMY_COURSES.map((course) => (
            <motion.div key={course.id} variants={fadeInUp}>
              <AcademyCourseCard course={course} />
            </motion.div>
          ))}
        </motion.div>
      </Container>
    </section>
  )
}
