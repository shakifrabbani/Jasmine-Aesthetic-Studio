import { motion } from 'framer-motion'
import { Container, Accordion, AccordionItem, SectionHeader } from '@/components/ui'
import { fadeInUp } from '@/animations/variants'
import { ACADEMY_FAQS } from '@/data/academy'

/** Academy-specific FAQ, styled to match the site-wide Faq section. */
export function AcademyFaq() {
  return (
    <section className="bg-neutral-50 py-24">
      <Container>
        <SectionHeader eyebrow="Good to Know" title="Frequently Asked Questions" />

        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.1 }}
          variants={fadeInUp}
          className="shadow-soft mx-auto max-w-3xl rounded-lg border border-neutral-100 bg-white px-6 sm:px-10"
        >
          <Accordion type="single" defaultValue={ACADEMY_FAQS[0].id}>
            {ACADEMY_FAQS.map((faq) => (
              <AccordionItem key={faq.id} value={faq.id} title={faq.question}>
                {faq.answer}
              </AccordionItem>
            ))}
          </Accordion>
        </motion.div>
      </Container>
    </section>
  )
}
