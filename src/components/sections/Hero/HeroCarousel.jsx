import { responsiveImage, HERO_SIZES } from '@/utils/responsiveImage'
import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { HeroSlide } from './HeroSlide'
import { cn } from '@/utils/cn'

/** How long each slide stays up. Drives the progress bar's CSS animation, whose end advances the slide. */
const AUTOPLAY_MS = 6500

/** The slide's own image, or the default art for its position (also when the image fails to load). */
function artFor(slide, index, defaultArt, broken) {
  const uploaded = slide?.hero_image_url || slide?.background_image_url
  return uploaded && !broken.has(uploaded) ? uploaded : defaultArt[index % defaultArt.length]
}

/**
 * The home hero both businesses share: campaign copy on the left, the slide's
 * artwork on the right in a glowing stage (light theme: a framed poster on
 * blush; dark theme: the art's own backdrop melts into the section, unless `framed`). Slides
 * advance when the active progress bar finishes, so hovering the copy (which
 * pauses the bar) pauses the carousel exactly where it is.
 *
 * @param {object[]} slides see HeroSlide, plus an optional `hero_image_url`
 * @param {string[]} defaultArt image per slide position, for slides without their own
 * @param {string} title the page's one (visually hidden) heading
 * @param {string} label what the carousel shows, for screen readers
 * @param {{icon, title:string, subtitle:string, className:string}[]} [chips] glass chips floating over the art
 * @param {{grid:string, copy?:string, stage:string, art:string}} layout classes that fit it to the page it heads
 * @param {boolean} [framed] keep the art a framed poster in the dark theme too — for photographs, which have no dark backdrop of their own to melt away
 * @param {boolean} [beads] the glossy beads around the art
 * @param {object} [slideProps] passed on to every HeroSlide
 */
export function HeroCarousel({
  slides,
  defaultArt,
  title,
  label,
  chips = [],
  layout,
  framed = false,
  beads = true,
  slideProps,
}) {
  const reduceMotion = useReducedMotion()
  const [activeIndex, setActiveIndex] = useState(0)
  const [isPaused, setIsPaused] = useState(false)
  const [brokenArt, setBrokenArt] = useState(() => new Set())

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
  const art = artFor(active, activeIndex, defaultArt, brokenArt)

  // Fetched ahead, so the next picture fades in rather than popping in once it
  // has downloaded.
  const nextIndex = (activeIndex + 1) % slides.length
  const nextArt = artFor(slides[nextIndex], nextIndex, defaultArt, brokenArt)
  useEffect(() => {
    if (nextArt === art) return
    // Give the visible hero priority; the next slide starts at low priority afterwards.
    const timer = window.setTimeout(() => {
      const props = responsiveImage(nextArt, HERO_SIZES)
      const image = new Image()
      image.fetchPriority = 'low'
      if (props.srcSet) { image.sizes = props.sizes; image.srcset = props.srcSet }
      image.src = props.src
    }, 2500)
    return () => window.clearTimeout(timer)
  }, [art, nextArt])

  return (
    <section
      aria-roledescription="carousel"
      aria-label={label}
      // Keyboard focus inside pauses it (WCAG 2.2.2) — but not a mouse click
      // on an arrow, or autoplay would stay stopped after the pointer leaves.
      onFocus={(event) => event.target.matches(':focus-visible') && setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
      className="relative isolate overflow-hidden bg-(--hero-ground) text-(--hero-ink)"
    >
      <HeroBackdrop />

      {/* The page's one heading names the business and stays put. The slide
          headings below are campaign copy that changes every few seconds —
          no use as a page title to a screen reader or a search engine — so
          they are h2s. */}
      <h1 className="sr-only">{title}</h1>

      <div className={cn('relative mx-auto grid', layout.grid)}>
        {/* Copy + controls. Hovering either (reading, reaching for a button)
            pauses the carousel; hovering the rest of this full-screen
            section doesn't, or desktop visitors would never see it move. */}
        {/* min-w-0: never wider than the screen, whatever its widest row needs. */}
        <div className="relative z-10 flex min-w-0 flex-col">
          <div onMouseEnter={pause} onMouseLeave={resume} className={layout.copy}>
            {/* initial={false}: the first slide's copy is simply there on load;
                only the slides after it animate in. */}
            <AnimatePresence mode="wait" initial={false}>
              <HeroSlide key={active.uuid ?? activeIndex} slide={active} {...slideProps} />
            </AnimatePresence>
          </div>

          {slides.length > 1 && (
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
                    <span className="relative block h-0.75 w-6 overflow-hidden rounded-full bg-black/10 transition-colors group-hover:bg-black/20 min-[400px]:w-10 sm:w-14 dark:bg-white/15 dark:group-hover:bg-white/25">
                      {index === activeIndex && (
                        <span
                          key={activeIndex}
                          onAnimationEnd={() => goTo(activeIndex + 1)}
                          className="hero-progress absolute inset-y-0 left-0 rounded-full bg-(--hero-accent)"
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
        <div className={cn('relative mx-auto w-full', layout.stage)}>
          <div
            aria-hidden="true"
            className="bg-primary/30 dark:bg-primary/45 absolute inset-[6%] rounded-full blur-[80px]"
          />
          <div
            aria-hidden="true"
            className="hero-orbit border-primary/25 absolute top-1/2 left-[-12%] -mt-[62%] aspect-square w-[124%] rounded-full border border-dashed dark:border-white/15"
          >
            <span className="absolute top-1/2 -left-1.5 h-3 w-3 rounded-full bg-(--hero-accent) shadow-[0_0_14px_4px_rgba(122,22,40,0.45)]" />
          </div>

          <div
            className={cn(
              'relative overflow-hidden shadow-[0_40px_90px_-30px_rgba(74,13,26,0.55)] ring-1',
              !framed && 'hero-art dark:rounded-none dark:shadow-none dark:ring-0',
              layout.art,
            )}
          >
            <AnimatePresence initial={false}>
              <motion.img
                key={art}
                {...responsiveImage(art, HERO_SIZES)}
                alt=""
                width="540"
                height="750"
                loading="eager"
                fetchPriority={activeIndex === 0 ? 'high' : 'auto'}
                onError={() => setBrokenArt((prev) => new Set(prev).add(art))}
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 1.08 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduceMotion ? 0.3 : 1.1, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-0 h-full w-full object-cover"
              />
            </AnimatePresence>
          </div>

          {/* Glass chips floating over the art */}
          {chips.map((chip) => (
            <FloatingChip key={chip.title} {...chip} />
          ))}

          {beads && (
            <>
              <Sphere className="hero-bob -top-6 left-[12%] h-9 w-9" />
              <Sphere className="hero-bob-slow right-[-4%] bottom-[22%] h-14 w-14" />
            </>
          )}
          <Sparkle className="hero-twinkle top-[18%] -left-6 h-5 w-5" />
          <Sparkle className="hero-twinkle-delayed right-[10%] -bottom-8 h-4 w-4" />
        </div>
      </div>
    </section>
  )
}

/** Soft blush glows (light) / maroon bokeh (dark) behind everything. */
function HeroBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
      <div className="absolute inset-0 bg-[radial-gradient(60%_55%_at_78%_45%,var(--hero-glow)_0%,transparent_70%)] dark:bg-[radial-gradient(55%_60%_at_75%_45%,var(--hero-glow)_0%,transparent_70%)]" />
      <div className="bg-primary/10 dark:bg-primary/15 absolute top-1/3 -left-40 h-112 w-md rounded-full blur-3xl" />
      <div className="bg-primary-soft/60 dark:bg-surface-dark/60 absolute -top-24 left-1/3 h-72 w-72 rounded-full blur-3xl" />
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
        'absolute z-10 flex items-center gap-3 rounded-2xl border border-white/80 bg-white/85 px-4 py-3 shadow-[0_18px_40px_-12px_rgba(43,10,18,0.35)] backdrop-blur-md dark:border-white/15 dark:bg-black/80',
        className,
      )}
    >
      <span className="bg-primary flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-[0_8px_20px_-6px_rgba(122,22,40,0.6)]">
        <Icon size={19} />
      </span>
      <span className="leading-tight">
        <span className="block text-sm font-semibold text-black dark:text-white">{title}</span>
        <span className="block text-xs text-neutral-500 dark:text-white/60">{subtitle}</span>
      </span>
    </div>
  )
}

/** Glossy burgundy bead — a small decorative accent around the artwork. */
function Sphere({ className }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'absolute z-10 rounded-full bg-[radial-gradient(circle_at_32%_28%,#f7dde2_0%,#c25a6e_28%,#7a1628_62%,#3d0a15_100%)] shadow-[0_10px_24px_-6px_rgba(74,13,26,0.55)]',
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
      className={cn('absolute z-10 text-(--hero-sparkle)', className)}
    >
      <path
        fill="currentColor"
        d="M12 0c.7 6.2 2.8 9.3 12 12-9.2 2.7-11.3 5.8-12 12-.7-6.2-2.8-9.3-12-12 9.2-2.7 11.3-5.8 12-12z"
      />
    </svg>
  )
}
