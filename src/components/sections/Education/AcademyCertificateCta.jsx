import { motion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { Button, Container } from '@/components/ui'
import { fadeInUp, staggerContainer } from '@/animations/variants'

/**
 * Slim CTA between the course listings and the FAQ — graduates can reach a
 * real person (via Contact) to authenticate a certificate. There's no
 * self-serve lookup tool (no backend yet), so this deliberately routes to a
 * person rather than faking an automated check.
 */
export function AcademyCertificateCta() {
  return (
    <section className="bg-background-alt pb-24">
      <Container>
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.3 }}
          variants={staggerContainer}
          className="flex flex-col items-center gap-6 rounded-lg border border-neutral-200 px-6 py-16 text-center"
        >
          <motion.h2 variants={fadeInUp} className="font-display max-w-xl text-2xl font-semibold xl:text-3xl">
            Already a graduate? Authenticate your certificate online.
          </motion.h2>
          <motion.div variants={fadeInUp}>
            <Button to="/#contact" variant="secondary" size="md" className="gap-2 uppercase">
              Verify a Certificate
              <ArrowRight size={16} />
            </Button>
          </motion.div>
        </motion.div>
      </Container>
    </section>
  )
}
