import { useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { CalendarCheck, ChevronLeft, ChevronRight, MapPin } from 'lucide-react'
import { useHomeContent } from '@/providers/HomeContentContext'
import { usePublicBranches } from '@/hooks/usePublicContent'
import { Skeleton } from '@/components/ui'
import { SITE_CONFIG } from '@/config/site'
import { HeroSlide } from './HeroSlide'
import { cn } from '@/utils/cn'

/** How long each slide stays up. Drives the progress bar's CSS animation, whose end advances the slide. */
const AUTOPLAY_MS = 6500

/**
 * The salon's own campaign artwork, one per slide, used whenever a slide has
 * no image uploaded in the CMS (admin → Website CMS → Hero Slides). A 640px
 * copy serves phones.
 */
const DEFAULT_ART = [1, 2, 3].map((n) => ({
  src: `/hero/hero-${n}.webp`,
  small: `/hero/hero-${n}-640.webp`,
}))

// Shown while the API is unreachable or the admin hasn't added any slides
// yet — the homepage's first-impression section must never render empty.
const FALLBACK_SLIDES = [
  {
    uuid: 'fallback',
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

/** The slide's uploaded image, or the campaign art for its position (also when the upload fails to load). */
function artFor(slide, index, broken) {
  const uploaded = slide?.hero_image_url || slide?.background_image_url
  return uploaded && !broken.has(uploaded)
    ? { src: uploaded, small: null }
    : DEFAULT_ART[index % DEFAULT_ART.length]
}

/**
 * Home hero: campaign copy on the left, the slide's artwork on the right in a
 * glowing stage (light theme: a framed poster on blush; dark theme: the art's
 * own berry backdrop melts into the section). Slides advance when the active
 * progress bar finishes, so hovering the copy (which pauses the bar) pauses
 * the carousel exactly where it is.
 */
export function Hero() {
  const { data, isLoading } = useHomeContent()
  const { data: branches } = usePublicBranches()
  const reduceMotion = useReducedMotion()
  const [activeIndex, setActiveIndex] = useState(0)
  const [isPaused, setIsPaused] = useState(false)
  const [brokenArt, setBrokenArt] = useState(() => new Set())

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

  const goTo = (index) => setActiveIndex((index + slides.length) % slides.length)
  const pause = () => setIsPaused(true)
  const resume = () => setIsPaused(false)
  const active = slides[activeIndex] ?? slides[0]
  const art = artFor(active, activeIndex, brokenArt)
  const branchCount = branches?.length ?? 0

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured offers"
      // Keyboard focus inside pauses it (WCAG 2.2.2) — but not a mouse click
      // on an arrow, or autoplay would stay stopped after the pointer leaves.
      onFocus={(event) => event.target.matches(':focus-visible') && setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
      className="relative isolate overflow-hidden bg-white text-black dark:bg-black dark:text-white"
    >
      <HeroBackdrop />

      {/* The page's one heading names the salon and stays put. The slide
          headings below are campaign copy that changes every few seconds —
          no use as a page title to a screen reader or a search engine — so
          they are h2s. */}
      <h1 className="sr-only">{SITE_CONFIG.fullName} — nail salon in Lahore</h1>

      {/*
        lg: at least one screen tall (capped), but a min-height, never a
        fixed one — a short laptop viewport (browser toolbars eat ~110px)
        grows the section instead of clipping the buttons. The `short` /
        `shorter` height tiers (globals.css) shrink type, spacing and the art
        so it still fits one screen there. Controls stay put between slides
        because the copy reserves room for a two-line heading (min-h below).
      */}
      <div className="lg:short:pb-6 relative mx-auto grid max-w-360 gap-12 px-6 pt-28 pb-16 lg:min-h-[min(100svh,62.5rem)] lg:grid-cols-[1.05fr_1fr] lg:items-center lg:gap-6 lg:px-16 lg:pt-24 lg:pb-10 xl:px-20">
        {/* Copy + controls. Hovering either (reading, reaching for a button)
            pauses the carousel; hovering the rest of this full-screen
            section doesn't, or desktop visitors would never see it move.
            On lg the copy reserves room for a two-line heading, so the
            controls under it stay put from slide to slide. */}
        <div className="relative z-10 flex flex-col">
          <div
            onMouseEnter={pause}
            onMouseLeave={resume}
            className="lg:short:min-h-[23rem] xl:short:min-h-[23rem] lg:min-h-122 xl:min-h-133"
          >
            {showSkeleton ? (
              <div className="flex flex-col gap-5">
                <Skeleton className="bg-primary-tint h-7 w-48 rounded-full dark:bg-white/10" />
                <Skeleton className="bg-primary-tint h-14 w-full max-w-md dark:bg-white/10" />
                <Skeleton className="bg-primary-tint h-20 w-full max-w-sm dark:bg-white/10" />
                <Skeleton className="bg-primary-tint h-16 w-full max-w-lg dark:bg-white/10" />
                <Skeleton className="bg-primary-tint h-14 w-72 rounded-full dark:bg-white/10" />
              </div>
            ) : (
              <AnimatePresence mode="wait">
                <HeroSlide key={active.uuid ?? activeIndex} slide={active} />
              </AnimatePresence>
            )}
          </div>

          {slides.length > 1 && !showSkeleton && (
            <div
              onMouseEnter={pause}
              onMouseLeave={resume}
              className="mt-10 flex items-center gap-5 lg:mt-6"
            >
              <p className="font-display text-sm text-neutral-500 tabular-nums dark:text-white/50">
                <span className="text-2xl font-semibold text-black dark:text-white">
                  {String(activeIndex + 1).padStart(2, '0')}
                </span>
                <span className="mx-1.5">/</span>
                {String(slides.length).padStart(2, '0')}
              </p>

              <div className="flex items-center gap-2">
                {slides.map((slide, index) => (
                  <button
                    key={slide.uuid ?? index}
                    type="button"
                    onClick={() => goTo(index)}
                    aria-label={`Go to slide ${index + 1}`}
                    aria-current={index === activeIndex}
                    className="group flex h-6 items-center"
                  >
                    <span className="relative block h-0.75 w-10 overflow-hidden rounded-full bg-black/10 transition-colors group-hover:bg-black/20 sm:w-14 dark:bg-white/15 dark:group-hover:bg-white/25">
                      {index === activeIndex && (
                        <span
                          key={activeIndex}
                          onAnimationEnd={() => goTo(activeIndex + 1)}
                          className="hero-progress bg-primary absolute inset-y-0 left-0 rounded-full"
                          style={{
                            animationDuration: `${AUTOPLAY_MS}ms`,
                            animationPlayState: isPaused ? 'paused' : 'running',
                          }}
                        />
                      )}
                    </span>
                  </button>
                ))}
              </div>

              <div className="ml-auto flex gap-2 lg:ml-4">
                <ArrowButton label="Previous slide" onClick={() => goTo(activeIndex - 1)}>
                  <ChevronLeft size={18} />
                </ArrowButton>
                <ArrowButton label="Next slide" onClick={() => goTo(activeIndex + 1)}>
                  <ChevronRight size={18} />
                </ArrowButton>
              </div>
            </div>
          )}
        </div>

        {/* Artwork stage */}
        <div className="lg:short:max-w-[min(37.5rem,70svh)] relative mx-auto w-full max-w-140 lg:max-w-150">
          <div
            aria-hidden="true"
            className="bg-primary/30 dark:bg-primary/45 absolute inset-[6%] rounded-full blur-[80px]"
          />
          <div
            aria-hidden="true"
            className="hero-orbit border-primary/25 absolute inset-[-5%] rounded-full border border-dashed dark:border-white/15"
          >
            <span className="bg-primary absolute top-1/2 -left-1.5 h-3 w-3 rounded-full shadow-[0_0_14px_4px_rgba(230,0,126,0.55)]" />
          </div>

          <div className="hero-art relative aspect-square overflow-hidden rounded-[2.25rem] shadow-[0_40px_90px_-30px_rgba(176,0,95,0.65)] ring-1 ring-white/70 dark:rounded-none dark:shadow-none dark:ring-0">
            <AnimatePresence initial={false}>
              <motion.img
                key={art.src}
                src={art.src}
                srcSet={art.small ? `${art.small} 640w, ${art.src} 1254w` : undefined}
                sizes="(min-width: 1024px) 600px, 92vw"
                alt=""
                width="1254"
                height="1254"
                loading="eager"
                fetchPriority={activeIndex === 0 ? 'high' : 'auto'}
                onError={() => setBrokenArt((prev) => new Set(prev).add(art.src))}
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 1.08 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduceMotion ? 0.3 : 1.1, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-0 h-full w-full object-cover"
              />
            </AnimatePresence>
          </div>

          {/* Glass chips floating over the art */}
          <FloatingChip
            className="hero-float -bottom-5 left-2 sm:-left-8 lg:bottom-[8%]"
            icon={CalendarCheck}
            title="Book online in a minute"
            subtitle="Pick your branch, time & artist"
          />
          {branchCount > 1 && (
            <FloatingChip
              className="hero-float-delayed -top-4 right-2 sm:-right-6 lg:top-[7%]"
              icon={MapPin}
              title={`${branchCount} branches`}
              subtitle="across Pakistan"
            />
          )}

          <Sphere className="hero-bob -top-6 left-[12%] h-9 w-9" />
          <Sphere className="hero-bob-slow right-[-4%] bottom-[22%] h-14 w-14" />
          <Sparkle className="hero-twinkle top-[18%] -left-6 h-5 w-5" />
          <Sparkle className="hero-twinkle-delayed right-[10%] -bottom-8 h-4 w-4" />
        </div>
      </div>
    </section>
  )
}

/** Soft blush glows (light) / berry bokeh (dark) behind everything. */
function HeroBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
      <div className="absolute inset-0 bg-[radial-gradient(60%_55%_at_78%_45%,#fde8f3_0%,transparent_70%)] dark:bg-[radial-gradient(55%_60%_at_75%_45%,rgba(230,0,126,0.28)_0%,transparent_70%)]" />
      <div className="bg-primary/10 dark:bg-primary/15 absolute top-1/3 -left-40 h-112 w-md rounded-full blur-3xl" />
      <div className="absolute -top-24 left-1/3 h-72 w-72 rounded-full bg-[#ffd1e8]/60 blur-3xl dark:bg-[#5a0b3a]/60" />
      {/* bokeh — only reads on the dark theme, like the lights in the artwork */}
      <div className="hidden dark:block">
        {[
          ['8%', '18%', 10],
          ['22%', '72%', 6],
          ['46%', '12%', 8],
          ['54%', '86%', 12],
          ['64%', '30%', 5],
          ['92%', '78%', 9],
        ].map(([left, top, size]) => (
          <span
            key={`${left}-${top}`}
            className="hero-twinkle absolute rounded-full bg-white/70 blur-[1px]"
            style={{ left, top, width: size, height: size }}
          />
        ))}
      </div>
    </div>
  )
}

function ArrowButton({ label, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="hover:border-primary hover:bg-primary dark:hover:border-primary dark:hover:bg-primary flex h-11 w-11 items-center justify-center rounded-full border border-black/10 bg-white/70 text-black shadow-sm backdrop-blur transition hover:text-white dark:border-white/15 dark:bg-white/5 dark:text-white"
    >
      {children}
    </button>
  )
}

function FloatingChip({ icon: Icon, title, subtitle, className }) {
  return (
    <div
      className={cn(
        'absolute z-10 flex items-center gap-3 rounded-2xl border border-white/80 bg-white/85 px-4 py-3 shadow-[0_18px_40px_-12px_rgba(42,10,30,0.35)] backdrop-blur-md dark:border-white/15 dark:bg-[#2a0a1e]/80',
        className,
      )}
    >
      <span className="bg-primary flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-[0_8px_20px_-6px_rgba(230,0,126,0.8)]">
        <Icon size={19} />
      </span>
      <span className="leading-tight">
        <span className="block text-sm font-semibold text-black dark:text-white">{title}</span>
        <span className="block text-xs text-neutral-500 dark:text-white/60">{subtitle}</span>
      </span>
    </div>
  )
}

/** Glossy pink bead, echoing the bubbles in the campaign artwork. */
function Sphere({ className }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'absolute z-10 rounded-full bg-[radial-gradient(circle_at_32%_28%,#ffe1f0_0%,#ff6db6_28%,#e6007e_62%,#8e004c_100%)] shadow-[0_10px_24px_-6px_rgba(176,0,95,0.6)]',
        className,
      )}
    />
  )
}

function Sparkle({ className }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={cn('text-primary dark:text-primary-tint absolute z-10', className)}
    >
      <path
        fill="currentColor"
        d="M12 0c.7 6.2 2.8 9.3 12 12-9.2 2.7-11.3 5.8-12 12-.7-6.2-2.8-9.3-12-12 9.2-2.7 11.3-5.8 12-12z"
      />
    </svg>
  )
}
