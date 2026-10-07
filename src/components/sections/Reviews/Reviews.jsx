import { motion } from 'framer-motion'
import { MessageSquare } from 'lucide-react'
import { Container, SectionHeader } from '@/components/ui'
import { ReviewCard } from './ReviewCard'
import { ReviewForm } from './ReviewForm'
import { usePublicReviews } from '@/hooks/usePublicContent'
import { fadeInUp, staggerContainer } from '@/animations/variants'

/**
 * Customer reviews: approved reviews on the left, a "write a review" form on
 * the right. Unlike Testimonials (curated by the admin, hides itself when
 * empty), this section always renders — the form is useful even with zero
 * reviews yet, since it's how the first ones arrive.
 */
export function Reviews() {
  const { data: reviews, isLoading } = usePublicReviews()
  const items = reviews ?? []

  return (
    <section id="reviews" className="bg-background scroll-mt-24 py-24">
      <Container>
        <SectionHeader
          eyebrow="Reviews"
          title="What Our Customers Say"
          description="Real feedback from real visits — see what people are saying, or share your own experience."
        />

        <div className="grid gap-10 lg:grid-cols-[1.2fr_1fr]">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.1 }}
            variants={staggerContainer}
            className="grid gap-6 sm:grid-cols-2"
          >
            {!isLoading && items.length === 0 && (
              <div className="col-span-full flex flex-col items-center gap-2 rounded-lg border border-dashed border-neutral-200 py-16 text-center">
                <MessageSquare className="text-neutral-300" size={28} />
                <p className="text-sm text-neutral-500">
                  No reviews yet — be the first to share your experience!
                </p>
              </div>
            )}
            {items.map((review) => (
              <ReviewCard key={review.uuid} review={review} />
            ))}
          </motion.div>

          <motion.div variants={fadeInUp} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.1 }}>
            <ReviewForm />
          </motion.div>
        </div>
      </Container>
    </section>
  )
}
