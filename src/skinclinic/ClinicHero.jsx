import { CalendarCheck } from 'lucide-react'
import { HeroCarousel } from '@/components/sections/Hero/HeroCarousel'
import { useClinicData } from './clinicData'

// One picture per slide, in order: each a 2:3 crop made for the petal arch (faces and the laser tip clear of its curve).
const ART = ['/hero/jasmine-clinic-hero.webp', '/hero/jasmine-hero-2.webp', '/hero/jasmine-clinic-laser.webp', '/hero/jasmine-clinic-laser-care.webp']

const BUTTONS = {
  primary_button_text: 'Book\u00a0Now', // never on two lines
  primary_button_link: '/book',
  secondary_button_text: 'Treatments',
  secondary_button_link: '/treatments',
}
// The brand's own lines (Brand Guidelines, pages 1, 4, 5 and 32).
const SLIDES = [
  {
    uuid: 'clinic-radiance',
    badge_text: 'Skin · Aesthetics · Wellness',
    heading: 'Where Science',
    highlighted_heading: 'Meets Radiance',
    description:
      'Safe, science-led skin care in a space that feels calm, personal and quietly luxurious.',
    ...BUTTONS,
  },
  {
    uuid: 'clinic-glow',
    badge_text: 'Consult · Treat · Glow',
    heading: 'Glow,',
    highlighted_heading: 'by design.',
    description: 'Your skin plan starts with a conversation.',
    ...BUTTONS,
  },
  {
    uuid: 'clinic-laser',
    badge_text: 'Laser · Precision · Care',
    heading: 'Laser care,',
    highlighted_heading: 'done gently.',
    description: 'Laser treatments planned around your skin, with comfort and safety at every step.',
    ...BUTTONS,
  },
  {
    uuid: 'clinic-plan',
    badge_text: 'Consult · Plan · Treat',
    heading: 'Clear skin,',
    highlighted_heading: 'step by step.',
    description: 'A plan made for your skin at your consultation, and followed through session by session.',
    ...BUTTONS,
  },
]

const SLIDE_PROPS = {
  services: [],
  buttonClass: 'max-[389px]:px-3!', // both fit a 360px phone
  badgeSize: 'text-[11px] lg:text-[13px]',
  headingSize:
    'tracking-[0.04em] text-[clamp(1.85rem,8.8vw,2.35rem)] sm:text-[2.9rem] md:text-[2.2rem] lg:text-[2.95rem] xl:text-[3.7rem] xl:short:text-[3.35rem] xl:shorter:text-[3.1rem]',
  highlightSize:
    'text-[clamp(2.9rem,14vw,3.7rem)] sm:text-[5rem] md:text-[3.6rem] lg:text-[5rem] lg:shorter:text-[4.75rem] xl:text-[6rem] xl:short:text-[5.5rem] xl:shorter:text-[5rem]',
  descriptionSize:
    'max-w-lg text-base sm:text-lg md:text-base lg:text-lg xl:text-xl xl:short:text-lg',
}

// Low on the picture: the logo is at the top of it.
const BOOKING_CHIP = {
  icon: CalendarCheck,
  title: 'Book online in a minute',
  subtitle: 'Choose a time that suits you',
  className: 'hero-float max-lg:hidden lg:-left-24 lg:bottom-[8%]',
}

/*
 * Copy and picture share the first screen, under the 4.75rem header: the
 * picture takes its height from the window (its width is 2/3 of that), and
 * stands in the brand's petal arch.
 */
const LAYOUT = {
  grid: 'max-w-7xl gap-8 px-5 pt-8 pb-10 min-[390px]:px-6 md:grid-cols-[1.35fr_1fr] md:items-center md:pl-12 lg:min-h-[min(calc(100svh-4.75rem),46rem)] lg:py-8 lg:pr-8 lg:pl-20 xl:pl-24',
  stage:
    'max-w-[clamp(8.5rem,calc((100svh-41rem)*2/3),12rem)] md:max-w-64 lg:max-w-[clamp(12rem,calc((100svh-9.5rem)*2/3),23rem)]',
  art: 'aspect-2/3 rounded-t-full ring-clinic-gold',
}

/** The clinic's home hero: the studio's carousel with the clinic's own pictures, words and arch. */
export function ClinicHero() {
  const { clinic } = useClinicData()
  const chips = clinic.online_booking ? [BOOKING_CHIP] : []

  return (
    <HeroCarousel
      slides={SLIDES}
      defaultArt={ART}
      title={clinic.name}
      label="The clinic at a glance"
      chips={chips}
      layout={LAYOUT}
      framed
      beads={false}
      slideProps={SLIDE_PROPS}
    />
  )
}
