import { useEffect, useState } from 'react'
import { CalendarCheck, MapPin } from 'lucide-react'
import { useHomeContent } from '@/providers/HomeContentContext'
import { usePublicBranches } from '@/hooks/usePublicContent'
import { SITE_CONFIG } from '@/config/site'
import { HeroCarousel } from './HeroCarousel'

/**
 * The salon's own campaign artwork, one per slide, used whenever a slide has
 * no image uploaded in the CMS (admin → Website CMS → Hero Slides): nails,
 * skin, hair — in the same order as FALLBACK_SLIDES below.
 */
const DEFAULT_ART = [1, 2, 3].map((n) => `/hero/jasmine-hero-${n}.webp`)

// Shown straight away, before the API answers, and for as long as it is
// unreachable or the admin hasn't added any slides — the homepage's
// first-impression section never waits on the network and is never empty.
const FALLBACK_BUTTONS = {
  primary_button_text: 'Book Now',
  primary_button_link: '/book',
  secondary_button_text: 'Our Services',
  secondary_button_link: '/services',
}
const FALLBACK_SLIDES = [
  {
    uuid: 'fallback-nails',
    badge_text: 'Jasmine Aesthetic Studio',
    heading: 'Hands That Look',
    highlighted_heading: 'Beautiful',
    description: 'Polished colour and delicate nail art, finished with care.',
    ...FALLBACK_BUTTONS,
  },
  {
    uuid: 'fallback-skin',
    badge_text: 'Skin & Facials',
    heading: 'Reveal Your',
    highlighted_heading: 'Natural Glow',
    description: 'Relaxing facials and skin care in a calm, comfortable studio.',
    ...FALLBACK_BUTTONS,
  },
  {
    uuid: 'fallback-hair',
    badge_text: 'Hair & Bridal',
    heading: 'Styled for Your',
    highlighted_heading: 'Special Day',
    description: 'Elegant hair styling for weddings, parties and every occasion.',
    ...FALLBACK_BUTTONS,
  },
]

// The CMS slides this browser last saw, so a returning visitor gets the current
// campaign at once instead of the defaults swapping to it a moment later. Kept
// a day at most: an old campaign must not greet someone back after weeks.
const SAVED_SLIDES_KEY = 'jasmine-hero-slides'
const SAVED_SLIDES_MAX_AGE_MS = 24 * 60 * 60 * 1000

function readSavedSlides() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVED_SLIDES_KEY))
    const isFresh = Date.now() - saved?.savedAt < SAVED_SLIDES_MAX_AGE_MS
    return isFresh && Array.isArray(saved.slides) ? saved.slides : []
  } catch {
    return []
  }
}

function saveSlides(slides) {
  try {
    if (slides.length > 0)
      localStorage.setItem(SAVED_SLIDES_KEY, JSON.stringify({ savedAt: Date.now(), slides }))
    else localStorage.removeItem(SAVED_SLIDES_KEY)
  } catch {
    // Storage blocked or full: the next visit simply starts from the defaults.
  }
}

/*
 * grid — lg: at least one screen tall (capped), but a min-height, never a
 * fixed one — a short laptop viewport (browser toolbars eat ~110px) grows the
 * section instead of clipping the buttons. The `short` / `shorter` height
 * tiers (globals.css) shrink type, spacing and the art so it still fits one
 * screen there, under the 4.75rem header.
 * copy — reserves room for a two-line heading, so the controls under it stay
 * put from slide to slide.
 */
const LAYOUT = {
  grid: 'lg:short:pb-6 max-w-360 gap-12 px-6 pt-10 pb-16 lg:min-h-[min(calc(100svh-4.75rem),58rem)] lg:grid-cols-[1.05fr_1fr] lg:items-center lg:gap-6 lg:px-16 lg:py-8 xl:px-20',
  copy: 'lg:short:min-h-[23rem] xl:short:min-h-[23rem] lg:min-h-122 xl:min-h-133',
  stage: 'lg:short:max-w-[min(29rem,52svh)] max-w-104 lg:max-w-116',
  art: 'aspect-18/25 rounded-t-full ring-gold',
}

// Cinzel is wide: sized so a CMS heading of about 16 letters still fits one line.
const SLIDE_PROPS = {
  badgeSize: 'text-[11px] lg:text-xs',
  headingSize:
    'tracking-[0.04em] text-[clamp(1.75rem,8.4vw,2.3rem)] sm:text-[2.6rem] lg:text-[2.7rem] lg:short:text-[2.5rem] xl:text-[3.1rem] xl:short:text-[2.8rem]',
  highlightSize:
    'text-[clamp(2.8rem,13.5vw,3.6rem)] sm:text-7xl lg:text-[4.75rem] lg:short:text-[4.25rem] lg:shorter:text-[3.9rem] xl:text-[5.5rem] xl:short:text-[4.75rem]',
  descriptionSize: 'max-w-lg text-base sm:text-lg lg:short:text-base',
  // Montserrat is wide: both buttons stay on one line on a phone.
  buttonClass: 'whitespace-nowrap max-sm:px-4 max-sm:text-[15px]',
}

/** The studio's home hero: its CMS slides, or the fallback campaign above. */
export function Hero() {
  const { data } = useHomeContent()
  const { data: branches } = usePublicBranches()

  const [savedSlides] = useState(readSavedSlides)
  const cmsSlides = data ? (data.hero_slides ?? []) : savedSlides
  const slides = cmsSlides.length > 0 ? cmsSlides : FALLBACK_SLIDES

  useEffect(() => {
    if (data) saveSlides(data.hero_slides ?? [])
  }, [data])

  const branchCount = branches?.length ?? 0
  const chips = [
    {
      icon: CalendarCheck,
      title: 'Book online in a minute',
      subtitle: 'Pick your branch, time & artist',
      className: 'hero-float -bottom-5 left-2 sm:-left-8 lg:bottom-[8%]',
    },
    branchCount > 1 && {
      icon: MapPin,
      title: `${branchCount} branches`,
      subtitle: 'across Pakistan',
      className: 'hero-float-delayed -top-4 right-2 sm:-right-6 lg:top-[7%]',
    },
  ].filter(Boolean)

  return (
    <HeroCarousel
      slides={slides}
      defaultArt={DEFAULT_ART}
      title={`${SITE_CONFIG.fullName} — beauty studio in Depalpur`}
      label="Featured offers"
      chips={chips}
      layout={LAYOUT}
      framed
      beads={false}
      slideProps={SLIDE_PROPS}
    />
  )
}
