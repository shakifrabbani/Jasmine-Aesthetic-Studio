import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Clapperboard, ExternalLink, Play, Square } from 'lucide-react'
import { Eyebrow, GoldenLine } from './brand'
import { useClinicData } from './clinicData'

const CHANNEL = 'https://www.youtube.com/@JasmineskinclinicDepalpur/shorts'

/** A single inline player: muted hover previews on desktop, tap-to-play on touch screens. */
export function YouTubeShorts({ items }) {
  const { youtube_shorts = [] } = useClinicData()
  const shorts = items ?? youtube_shorts
  const [playing, setPlaying] = useState(null)
  const rail = useRef(null)

  useEffect(() => {
    const stopWhenHidden = () => {
      if (document.hidden) setPlaying(null)
    }
    const stopOnEscape = (event) => {
      if (event.key === 'Escape') setPlaying(null)
    }
    document.addEventListener('visibilitychange', stopWhenHidden)
    document.addEventListener('keydown', stopOnEscape)
    return () => {
      document.removeEventListener('visibilitychange', stopWhenHidden)
      document.removeEventListener('keydown', stopOnEscape)
    }
  }, [])

  if (shorts.length === 0) return null

  const scroll = (direction) =>
    rail.current?.scrollBy({
      left: direction * rail.current.clientWidth * 0.8,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
    })

  return (
    <section
      id="youtube-shorts"
      aria-labelledby="shorts-heading"
      className="bg-clinic-band scroll-mt-24 py-16 sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-5 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-xl">
            <Eyebrow>Inside Jasmine</Eyebrow>
            <h2
              id="shorts-heading"
              className="font-display text-clinic-brand mt-3 text-3xl font-semibold tracking-[0.04em] sm:text-4xl"
            >
              A little closer to our care
            </h2>
            <GoldenLine className="mt-5" />
            <p className="text-clinic-muted mt-5">
              Meet our team, explore treatments and catch moments from the clinic in our YouTube
              Shorts.
            </p>
          </div>
          <a
            href={CHANNEL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-clinic-brand border-clinic-line inline-flex items-center gap-2 rounded-full border px-5 py-3 text-sm font-semibold hover:underline"
          >
            <Clapperboard size={19} /> Visit our channel <ExternalLink size={14} />
          </a>
        </div>

        <ul ref={rail} className="mt-9 flex snap-x snap-mandatory gap-5 overflow-x-auto pb-4">
          {shorts.map((short) => (
            <ShortCard
              key={short.uuid}
              short={short}
              active={playing === short.uuid}
              onPlay={() => setPlaying(short.uuid)}
              onStop={() => setPlaying((current) => (current === short.uuid ? null : current))}
            />
          ))}
        </ul>
        <div className="mt-3 flex items-center justify-between gap-4">
          <p className="text-clinic-muted text-xs">
            Swipe or scroll to explore · {shorts.length} Shorts
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              aria-label="Scroll to previous Shorts"
              onClick={() => scroll(-1)}
              className="border-clinic-line text-clinic-brand hover:bg-clinic-card rounded-full border p-3"
            >
              <ArrowLeft size={18} />
            </button>
            <button
              type="button"
              aria-label="Scroll to next Shorts"
              onClick={() => scroll(1)}
              className="border-clinic-line text-clinic-brand hover:bg-clinic-card rounded-full border p-3"
            >
              <ArrowRight size={18} />
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}

function ShortCard({ short, active, onPlay, onStop }) {
  const card = useRef(null)
  const control = useRef(null)

  useEffect(() => {
    if (!active) return
    // Stop when the card leaves the page or is swiped out of the horizontal rail.
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.intersectionRatio < 0.25) onStop()
      },
      { threshold: 0.25 },
    )
    observer.observe(card.current)
    return () => observer.disconnect()
  }, [active, onStop])

  const playManually = () => {
    control.current?.focus({ preventScroll: true })
    onPlay()
  }

  return (
    <li
      ref={card}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse' && window.matchMedia('(hover: hover)').matches) onPlay()
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse') onStop()
      }}
      className="group border-clinic-line bg-clinic-card w-[76%] max-w-80 shrink-0 snap-start overflow-hidden rounded-xl border shadow-sm sm:w-[44%] lg:w-[calc(25%-15px)]"
    >
      <div className="relative aspect-[9/16] overflow-hidden bg-[#2a0a0e]">
        <img
          src={short.thumbnail_url}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
        />
        {active ? (
          <iframe
            title={short.title}
            src={`https://www.youtube-nocookie.com/embed/${short.video_id}?autoplay=1&mute=1&playsinline=1&rel=0`}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            className="absolute inset-0 h-full w-full border-0 bg-black"
          />
        ) : (
          <button
            type="button"
            onClick={playManually}
            aria-label={`Play ${short.title}`}
            className="focus-visible:ring-clinic-gold absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/10 outline-none focus-visible:ring-2 focus-visible:ring-inset"
          >
            <span className="absolute top-3 left-3 flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-xs font-semibold text-white">
              <Clapperboard size={14} /> Shorts
            </span>
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="text-clinic-brand flex h-14 w-14 items-center justify-center rounded-full bg-white/95 shadow-lg">
                <Play size={22} fill="currentColor" className="ml-1" />
              </span>
            </span>
            <span className="absolute bottom-4 left-4 text-xs font-medium tracking-wider text-white uppercase">
              Hover or tap to play
            </span>
          </button>
        )}
      </div>
      <button
        ref={control}
        type="button"
        aria-label={`${active ? 'Stop' : 'Play'} ${short.title}`}
        aria-pressed={active}
        onClick={active ? onStop : onPlay}
        className="text-clinic-ink focus-visible:ring-clinic-gold flex h-36 w-full items-start gap-3 p-4 text-left text-sm leading-relaxed font-medium outline-none focus-visible:ring-2 focus-visible:ring-inset"
      >
        <span className="flex-1">
          <span className="line-clamp-3">{short.title}</span>
          {active && (
            <span className="text-clinic-muted mt-1 block text-xs">
              Use player controls for sound
            </span>
          )}
        </span>
        {active ? (
          <Square size={16} className="mt-1 shrink-0" />
        ) : (
          <Play size={16} className="mt-1 shrink-0" />
        )}
      </button>
    </li>
  )
}
