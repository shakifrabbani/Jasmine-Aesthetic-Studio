import { motion } from 'framer-motion'
import { Container, Accordion, AccordionItem, SectionHeader, Skeleton } from '@/components/ui'
import { fadeInUp } from '@/animations/variants'
import { useHomeContent } from '@/providers/HomeContentContext'

/**
 * FAQ section — reuses the existing ui/Accordion (already animated: height
 * + opacity expand, rotating chevron) inside a single elegant card, rather
 * than building a bespoke accordion just for this section. Renders nothing
 * if there are no published FAQs yet.
 */
export function Faq() {
  const { data, isLoading } = useHomeContent()
  const faqs = data?.faqs ?? []

  if (!isLoading && faqs.length === 0) return null

  return (
    <section className="bg-background-alt py-24">
      <Container>
        <SectionHeader
          eyebrow="FAQ"
          title="Frequently Asked Questions"
          description="Everything you need to know before your visit"
        />

        {isLoading && faqs.length === 0 ? (
          <div className="mx-auto max-w-3xl space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : (
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.1 }}
            variants={fadeInUp}
            className="shadow-soft mx-auto max-w-3xl rounded-lg border border-neutral-100 bg-white px-6 sm:px-10"
          >
            <Accordion type="single" defaultValue={faqs[0]?.uuid}>
              {faqs.map((faq) => (
                <AccordionItem key={faq.uuid} value={faq.uuid} title={faq.question}>
                  {faq.answer}
                </AccordionItem>
              ))}
            </Accordion>
          </motion.div>
        )}
      </Container>
    </section>
  )
}
