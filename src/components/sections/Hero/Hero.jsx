import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useInterval } from '@/hooks/useInterval'
import { useHomeContent } from '@/providers/HomeContentContext'
import { Skeleton } from '@/components/ui'
import { HeroSlide } from './HeroSlide'
import { cn } from '@/utils/cn'

const AUTOPLAY_MS = 6000

// Shown while the API is unreachable or the admin hasn't added any slides
// yet — the homepage's first-impression section must never render empty.
const FALLBACK_IMAGE = '/hero-nails.webp'

const FALLBACK_SLIDES = [
  {
    uuid: 'fallback',
    hero_image_url: FALLBACK_IMAGE,
    badge_text: "Trending Nail Bar by Layb's",
    heading: 'Nails That Are Always',
    highlighted_heading: 'Trending',
    description:
      'Manicures, pedicures, gel, extensions and hand-painted nail art by certified nail artists — at every branch.',
    primary_button_text: 'Book Appointment',
    primary_button_link: '/book',
    secondary_button_text: 'Explore Services',
    secondary_button_link: '/services',
  },
]

export function Hero() {
  const { data, isLoading } = useHomeContent()
  const [activeIndex, setActiveIndex] = useState(0)
  const [isPaused, setIsPaused] = useState(false)

  const apiSlides = data?.hero_slides ?? []
  const showSkeleton = isLoading && apiSlides.length === 0
  const slides = apiSlides.length > 0 ? apiSlides : FALLBACK_SLIDES

  // Reset to the first slide whenever the slide count changes (e.g. once the
  // API data replaces the fallback) — adjusted during render, not in an
  // effect, per React's guidance for state that derives from a prop change.
  const [prevSlideCount, setPrevSlideCount] = useState(slides.length)
  if (slides.length !== prevSlideCount) {
    setPrevSlideCount(slides.length)
    setActiveIndex(0)
  }

  useInterval(
    () => setActiveIndex((current) => (current + 1) % slides.length),
    isPaused || slides.length <= 1 ? null : AUTOPLAY_MS,
  )

  function goTo(index) {
    setActiveIndex(index)
  }
  function goPrev() {
    setActiveIndex((current) => (current - 1 + slides.length) % slides.length)
  }
  function goNext() {
    setActiveIndex((current) => (current + 1) % slides.length)
  }

  if (showSkeleton) {
    return (
      <section className="relative overflow-hidden bg-white dark:bg-black text-black dark:text-white">
        <div className="mx-auto grid max-w-[1600px] lg:h-svh lg:grid-cols-2 lg:items-stretch">
          <div className="relative z-10 flex flex-col items-start justify-center gap-5 px-6 pt-32 pb-16 lg:h-full lg:px-16 lg:pt-40 lg:pb-32 xl:px-24">
            <Skeleton className="h-4 w-40 bg-primary-tint dark:bg-white/10" />
            <Skeleton className="h-16 w-full max-w-md bg-primary-tint dark:bg-white/10" />
            <Skeleton className="h-20 w-full max-w-md bg-primary-tint dark:bg-white/10" />
            <Skeleton className="h-12 w-64 bg-primary-tint dark:bg-white/10" />
          </div>
          <div className="relative h-90 sm:h-120 lg:h-full">
            <Skeleton className="absolute inset-0 rounded-none bg-primary-tint/60 dark:bg-white/5" />
          </div>
        </div>
      </section>
    )
  }

  const active = slides[activeIndex] ?? slides[0]
  const heroImage = active.hero_image_url || active.background_image_url || FALLBACK_IMAGE

  return (
    <section
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="relative overflow-hidden bg-white dark:bg-black text-black dark:text-white"
    >
      {/*
        Fixed height on lg: (not min-height) — the row must never grow or
        shrink to fit whatever text a given slide has, or the arrows/dots
        below (absolutely positioned against the section, not the text)
        visibly jump between slides. HeroSlide.jsx caps its own content
        height too (line-clamp + min-h on the description) so text is never
        the thing overflowing this fixed box in the first place.
      */}
      <div className="mx-auto grid max-w-[1600px] lg:h-svh lg:grid-cols-2 lg:items-stretch">
        <div className="relative z-10 flex items-center overflow-hidden px-6 pt-32 pb-16 lg:h-full lg:px-16 lg:pt-40 lg:pb-32 xl:px-24">
          <AnimatePresence mode="wait">
            <HeroSlide key={active.uuid ?? activeIndex} slide={active} />
          </AnimatePresence>
        </div>

        {/*
          The salon's artwork style: the photo sits in a tall arch over a
          magenta disc. A slide without its own upload uses the brand image
          rather than an empty gradient — this is the site's first impression.
        */}
        <div className="relative flex h-110 items-end justify-center overflow-hidden px-6 sm:h-130 lg:h-full lg:items-center lg:pt-24">
          <div
            aria-hidden="true"
            className="bg-primary absolute bottom-[-12%] left-1/2 aspect-square w-[min(118%,640px)] -translate-x-1/2 rounded-full opacity-90 lg:top-1/2 lg:bottom-auto lg:-translate-y-[38%]"
          />
          <div
            aria-hidden="true"
            className="absolute top-[14%] right-[8%] hidden h-40 w-40 rounded-full border-[18px] border-primary/15 dark:border-white/10 lg:block"
          />
          <div className="relative aspect-[5/6] h-[92%] max-h-[640px] overflow-hidden rounded-t-full border-[6px] border-white/90 shadow-[0_30px_80px_rgb(0_0_0/0.35)] lg:h-[72%]">
            <AnimatePresence mode="sync">
              <motion.img
                key={heroImage}
                src={heroImage}
                alt=""
                loading="eager"
                fetchPriority="high"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.5 }}
                className="absolute inset-0 h-full w-full object-cover object-top"
              />
            </AnimatePresence>
          </div>
        </div>
      </div>

      {slides.length > 1 && (
        <>
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous slide"
            className="absolute top-1/2 left-4 z-20 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-black/15 dark:border-white/30 text-black dark:text-white transition-colors hover:bg-black/5 dark:hover:bg-white/10 sm:flex"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Next slide"
            className="absolute top-1/2 right-4 z-20 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-black/15 dark:border-white/30 text-black dark:text-white transition-colors hover:bg-black/5 dark:hover:bg-white/10 sm:flex"
          >
            <ChevronRight size={18} />
          </button>

          <div className="absolute bottom-6 left-1/2 z-20 flex -translate-x-1/2">
            {slides.map((slide, index) => (
              <button
                key={slide.uuid ?? index}
                type="button"
                onClick={() => goTo(index)}
                aria-label={`Go to slide ${index + 1}`}
                aria-current={index === activeIndex}
                className="group flex h-6 w-6 items-center justify-center"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'h-2 rounded-full transition-all',
                    index === activeIndex
                      ? 'bg-primary w-6'
                      : 'w-2 bg-black/20 dark:bg-white/40 group-hover:bg-black/40 dark:group-hover:bg-white/60',
                  )}
                />
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
