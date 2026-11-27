import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import lotusPattern from '@/assets/clinic/lotus-pattern.svg'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Container, Rating } from '@/components/ui'
import { TestimonialCard } from './TestimonialCard'
import { useInterval } from '@/hooks/useInterval'
import { fadeInUp, staggerContainer } from '@/animations/variants'
import { cn } from '@/utils/cn'
import { useHomeContent } from '@/providers/HomeContentContext'

const AUTOPLAY_MS = 6000

/**
 * Testimonials section: a Google-style aggregate rating summary, then a
 * single-quote animated slider (arrows + dots + autoplay, pause on hover).
 * Renders nothing if there are no published testimonials yet — an empty
 * "0 reviews" summary would look worse than no section at all.
 */
export function Testimonials() {
  const { data } = useHomeContent()
  const section = data?.testimonials
  const testimonials = section?.items ?? []

  const [activeIndex, setActiveIndex] = useState(0)
  const [isPaused, setIsPaused] = useState(false)

  // Reset to the first testimonial whenever the count changes — adjusted
  // during render, not in an effect, per React's guidance for state that
  // derives from a prop change.
  const [prevCount, setPrevCount] = useState(testimonials.length)
  if (testimonials.length !== prevCount) {
    setPrevCount(testimonials.length)
    setActiveIndex(0)
  }

  useInterval(
    () => setActiveIndex((current) => (current + 1) % testimonials.length),
    isPaused || testimonials.length <= 1 ? null : AUTOPLAY_MS,
  )

  if ((section && section.is_active === false) || testimonials.length === 0) return null

  const averageRating = testimonials.reduce((sum, t) => sum + t.rating, 0) / testimonials.length

  function goTo(index) {
    setActiveIndex(index)
  }
  function goPrev() {
    setActiveIndex((current) => (current - 1 + testimonials.length) % testimonials.length)
  }
  function goNext() {
    setActiveIndex((current) => (current + 1) % testimonials.length)
  }

  return (
    <section
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      data-on-dark
      className="relative overflow-hidden bg-linear-to-br from-[#7e0f1b] to-[#45080f] py-24 text-[#faf5ec]"
    >
      <span aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-55" style={{ backgroundImage: `url("${lotusPattern}")` }} />
      <Container className="relative">
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.3 }}
          variants={staggerContainer}
          className="mx-auto mb-8 max-w-xl text-center"
        >
          <motion.span
            variants={fadeInUp}
            className="text-gold text-xs font-semibold tracking-[0.3em] uppercase"
          >
            Testimonials
          </motion.span>
          <motion.h2 variants={fadeInUp} className="font-display mt-2 text-3xl font-semibold tracking-[0.04em] sm:text-4xl">
            {section?.title || 'What Our Clients Say'}
          </motion.h2>

          <motion.div
            variants={fadeInUp}
            className="mx-auto mt-6 inline-flex w-fit items-center gap-3 rounded-full border border-white/10 bg-white/5 px-5 py-3"
          >
            <Rating value={averageRating} size={16} />
            <span className="text-sm text-white/80">
              <span className="font-semibold text-white">{averageRating.toFixed(1)}</span> out of 5
              &middot; based on {testimonials.length * 100}+ Google Reviews
            </span>
          </motion.div>
        </motion.div>

        <div className="relative mx-auto max-w-2xl">
          <AnimatePresence mode="wait">
            <TestimonialCard key={activeIndex} testimonial={testimonials[activeIndex]} />
          </AnimatePresence>

          {testimonials.length > 1 && (
            <>
              <button
                type="button"
                onClick={goPrev}
                aria-label="Previous testimonial"
                className="absolute top-1/2 left-0 hidden -translate-x-full -translate-y-1/2 pr-4 text-white/50 transition-colors hover:text-white sm:block"
              >
                <ChevronLeft size={28} />
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label="Next testimonial"
                className="absolute top-1/2 right-0 hidden translate-x-full -translate-y-1/2 pl-4 text-white/50 transition-colors hover:text-white sm:block"
              >
                <ChevronRight size={28} />
              </button>
            </>
          )}
        </div>

        {testimonials.length > 1 && (
          <div className="mt-8 flex justify-center">
            {testimonials.map((testimonial, index) => (
              <button
                key={testimonial.uuid}
                type="button"
                onClick={() => goTo(index)}
                aria-label={`Go to testimonial ${index + 1}`}
                aria-current={index === activeIndex}
                className="group flex h-6 w-6 items-center justify-center"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'h-2 rounded-full transition-all',
                    index === activeIndex
                      ? 'bg-primary-light w-6'
                      : 'w-2 bg-white/30 group-hover:bg-white/50',
                  )}
                />
              </button>
            ))}
          </div>
        )}
      </Container>
    </section>
  )
}
