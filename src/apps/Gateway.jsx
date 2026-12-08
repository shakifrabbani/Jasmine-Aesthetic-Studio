import { useLayoutEffect } from 'react'
import { ArrowDown, ArrowUpRight, MapPin, Sparkles } from 'lucide-react'
import { MotionConfig } from 'framer-motion'
import { Discover } from './discover/Discover'
import { AnimatedWords, EntranceImage, HomeReveal } from './HomeMotion'
import symbol from '@/assets/studio/studio-logo-symbol-gold.svg'
import { ThemeProvider } from '@/providers/ThemeProvider'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import studioImage from '@/assets/gateway/studio-editorial.jpg'
import clinicImage from '@/assets/gateway/clinic-editorial.jpg'
import { CLINIC_BASE, STUDIO_BASE } from '@/constants/routes'

const BUSINESSES = [
  {
    href: STUDIO_BASE,
    name: 'Aesthetic Studio',
    eyebrow: 'The art of beauty',
    text: 'From an everyday refresh to your most memorable day.',
    services: ['Hair & styling', 'Nails & beauty', 'Bridal'],
    image: studioImage,
    action: 'Explore the studio',
  },
  {
    href: CLINIC_BASE,
    name: 'Skin Clinic',
    eyebrow: 'Where science meets radiance',
    text: 'Thoughtful skin care, with a personal approach to you.',
    services: ['Skin treatments', 'Facials', 'Consultations'],
    image: clinicImage,
    action: 'Explore the clinic',
  },
]

/** The two businesses share an editorial entrance and keep their own destinations. */
function GatewayContent() {
  const isHome = window.location.pathname === '/'
  useLayoutEffect(() => {
    document.documentElement.dataset.brand = 'clinic'
    document.head.querySelectorAll('[data-seo-static]').forEach((tag) => tag.remove())
  }, [])

  return (
    <MotionConfig reducedMotion="user">
      <main className="bg-clinic-page text-clinic-ink">
        <section aria-label="Choose your Jasmine experience" className="relative overflow-hidden">
          <title>
            {isHome ? 'Jasmine - Aesthetic Studio & Skin Clinic' : 'Page not found | Jasmine'}
          </title>
          {!isHome && <meta name="robots" content="noindex" />}
          {isHome && (
            <meta
              name="description"
              content="Explore Jasmine Aesthetic Studio and Skin Clinic in Depalpur. Discover hair, beauty, bridal and skin treatments, meet the team, watch our Shorts and book your visit."
            />
          )}
          <div
            aria-hidden="true"
            className="bg-clinic-gold/10 pointer-events-none absolute -top-48 -right-48 h-[40rem] w-[40rem] rounded-full blur-3xl"
          />
          <div className="relative mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-12">
            <div className="border-clinic-gold/50 bg-primary flex items-center justify-between gap-4 rounded-b-2xl border-b px-4 py-5 sm:px-6 sm:py-6">
              <div className="flex items-center gap-3">
                <img src={symbol} alt="" width="400" height="265" className="h-7 w-auto sm:h-11" />
                <span className="font-display text-clinic-gold text-xl font-semibold tracking-[0.12em] sm:text-3xl">
                  JASMINE
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <a
                  href={isHome ? '#find-us' : '/#find-us'}
                  className="text-background focus-visible:outline-clinic-gold hidden min-h-11 items-center gap-1.5 rounded-md text-xs underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 sm:inline-flex sm:text-sm"
                >
                  <MapPin size={15} aria-hidden="true" /> Depalpur
                  <span className="hidden sm:inline">, Pakistan</span>
                </a>
                <ThemeToggle
                  onDark
                  className="border-clinic-gold/50 focus-visible:outline-clinic-gold h-11 w-11 shrink-0 border focus-visible:outline-2 focus-visible:outline-offset-2"
                />
              </div>
            </div>
            <div className="grid items-end gap-5 pt-8 pb-7 sm:pt-10 sm:pb-8 lg:grid-cols-[1.3fr_1fr] lg:gap-14">
              <div>
                <HomeReveal
                  as="p"
                  className="text-clinic-brand mb-3 flex items-center gap-2 text-[10px] font-semibold tracking-[0.22em] uppercase sm:text-xs"
                >
                  <Sparkles size={14} aria-hidden="true" /> Welcome to your kind of care
                </HomeReveal>
                <h1 className="font-display text-clinic-brand text-[2.6rem] leading-[1.08] font-medium tracking-tight sm:text-5xl lg:text-[3.5rem]">
                  {isHome ? (
                    <AnimatedWords text="Two worlds. One Jasmine." italicLast />
                  ) : (
                    'Let us find your Jasmine.'
                  )}
                </h1>
              </div>
              <HomeReveal
                as="p"
                index={2}
                className="text-clinic-muted max-w-md text-sm leading-7 lg:justify-self-end"
              >
                {isHome
                  ? 'A little beauty. A little self-care. Discover our studio and skin clinic, and find the experience that feels right for you.'
                  : 'That page could not be found. Explore our aesthetic studio or skin clinic below.'}
              </HomeReveal>
            </div>
            <div className="grid gap-6 md:grid-cols-2 lg:gap-8">
              {BUSINESSES.map((business, index) => (
                <HomeReveal
                  as="a"
                  index={index}
                  hoverLift
                  key={business.href}
                  href={business.href}
                  aria-label={`Jasmine ${business.name}`}
                  className="group border-clinic-line dark:border-clinic-gold/50 bg-primary text-background focus-visible:outline-clinic-brand flex min-w-0 flex-col overflow-hidden rounded-[1.25rem] border shadow-[0_16px_38px_-24px_rgba(76,34,25,0.55)] transition-shadow duration-300 hover:shadow-[0_22px_45px_-20px_rgba(76,34,25,0.45)] focus-visible:outline-3 focus-visible:outline-offset-4"
                >
                  <div className="relative aspect-[3/2] overflow-hidden">
                    <div className="h-full w-full transition-transform duration-700 motion-safe:group-hover:scale-[1.035] motion-safe:group-focus-visible:scale-[1.035] motion-reduce:transition-none">
                      <EntranceImage
                        src={business.image}
                        alt=""
                        width="1536"
                        height="1024"
                        fetchPriority={index === 0 ? 'high' : 'auto'}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div
                      aria-hidden="true"
                      className="from-brand-maroon/25 absolute inset-0 bg-gradient-to-t via-transparent to-transparent"
                    />
                    <span className="border-clinic-gold/50 bg-clinic-card/95 text-clinic-brand absolute top-4 left-4 rounded-full border px-3 py-2 text-[10px] font-semibold tracking-[0.16em] uppercase sm:top-5 sm:left-5">
                      Jasmine {index === 0 ? 'Studio' : 'Clinic'}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col px-5 pt-5 pb-5 sm:px-7 sm:pt-6 sm:pb-6">
                    <p className="text-clinic-gold text-[9px] font-semibold tracking-[0.2em] uppercase sm:text-[10px]">
                      {business.eyebrow}
                    </p>
                    <h2 className="font-display text-clinic-gold mt-2 text-[2rem] leading-tight font-medium sm:text-4xl">
                      {business.name}
                    </h2>
                    <p className="text-primary-soft mt-2 text-xs leading-6 sm:text-sm">
                      {business.text}
                    </p>
                    <div className="text-primary-soft mt-4 flex flex-wrap gap-x-3 gap-y-2 text-[10px] sm:text-xs">
                      {business.services.map((service, i) => (
                        <span key={service} className="inline-flex items-center gap-3">
                          {i > 0 && (
                            <span
                              aria-hidden="true"
                              className="bg-clinic-gold h-1 w-1 rounded-full"
                            />
                          )}
                          {service}
                        </span>
                      ))}
                    </div>
                    <div className="border-clinic-gold/35 mt-5 flex items-center justify-between gap-3 border-t pt-4">
                      <span className="text-xs font-semibold tracking-wide sm:text-sm">
                        {business.action}
                      </span>
                      <span className="bg-clinic-gold text-brand-maroon group-hover:bg-background flex h-10 w-10 items-center justify-center rounded-full transition-[background-color,transform] duration-300 motion-safe:group-hover:rotate-45 motion-safe:group-focus-visible:rotate-45">
                        <ArrowUpRight size={20} aria-hidden="true" />
                      </span>
                    </div>
                  </div>
                </HomeReveal>
              ))}
            </div>
            {isHome && (
              <div className="flex flex-col items-center justify-between gap-3 py-6 sm:flex-row sm:py-7">
                <p className="text-clinic-muted text-center text-xs sm:text-left">
                  Beauty, skin & a little time for yourself.
                </p>
                <a
                  href="#discover"
                  className="text-clinic-brand hover:bg-clinic-band focus-visible:outline-clinic-brand inline-flex min-h-11 items-center gap-3 rounded-full px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  Explore all of Jasmine <ArrowDown size={16} aria-hidden="true" />
                </a>
              </div>
            )}
            {!isHome && <div className="h-10" />}
          </div>
        </section>
        {isHome && <Discover />}
      </main>
    </MotionConfig>
  )
}

export default function Gateway() {
  return (
    <ThemeProvider>
      <GatewayContent />
    </ThemeProvider>
  )
}
