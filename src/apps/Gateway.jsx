import { useEffect } from 'react'
import { ArrowDown, ArrowUpRight, MapPin, Sparkles } from 'lucide-react'
import { MotionConfig } from 'framer-motion'
import { Discover } from './discover/Discover'
import symbol from '@/assets/studio/studio-logo-symbol-crimson.svg'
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
export default function Gateway() {
  const isHome = window.location.pathname === '/'
  useEffect(() => {
    document.documentElement.removeAttribute('data-theme')
    document.documentElement.dataset.brand = 'clinic'
    document.head.querySelectorAll('[data-seo-static]').forEach((tag) => tag.remove())
  }, [])

  return (
    <MotionConfig reducedMotion="user">
      <main className="bg-[#faf5ec] text-[#1c1315]">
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
            className="pointer-events-none absolute -top-48 -right-48 h-[40rem] w-[40rem] rounded-full bg-[#ead9b9]/30 blur-3xl"
          />
          <div className="relative mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-12">
            <div className="flex items-center justify-between gap-4 border-b border-[#dfcfb6] py-5 sm:py-6">
              <div className="flex items-center gap-3">
                <img src={symbol} alt="" width="400" height="265" className="h-9 w-auto sm:h-11" />
                <span className="font-display text-2xl font-semibold tracking-[0.12em] text-[#7e0f1b] sm:text-3xl">
                  JASMINE
                </span>
              </div>
              <a
                href={isHome ? '#find-us' : '/#find-us'}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-md text-xs text-[#64564e] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#7e0f1b] sm:text-sm"
              >
                <MapPin size={15} aria-hidden="true" /> Depalpur
                <span className="hidden sm:inline">, Pakistan</span>
              </a>
            </div>
            <div className="grid items-end gap-5 pt-8 pb-7 sm:pt-10 sm:pb-8 lg:grid-cols-[1.3fr_1fr] lg:gap-14">
              <div>
                <p className="mb-3 flex items-center gap-2 text-[10px] font-semibold tracking-[0.22em] text-[#7e0f1b] uppercase sm:text-xs">
                  <Sparkles size={14} aria-hidden="true" /> Welcome to your kind of care
                </p>
                <h1 className="font-display text-[2.6rem] leading-[1.08] font-medium tracking-tight text-[#64101a] sm:text-5xl lg:text-[3.5rem]">
                  {isHome ? (
                    <>
                      Two worlds.
                      <br className="sm:hidden" /> One <span className="italic">Jasmine.</span>
                    </>
                  ) : (
                    'Let us find your Jasmine.'
                  )}
                </h1>
              </div>
              <p className="max-w-md text-sm leading-7 text-[#6d5c54] lg:justify-self-end">
                {isHome
                  ? 'A little beauty. A little self-care. Discover our studio and skin clinic, and find the experience that feels right for you.'
                  : 'That page could not be found. Explore our aesthetic studio or skin clinic below.'}
              </p>
            </div>
            <div className="grid gap-6 md:grid-cols-2 lg:gap-8">
              {BUSINESSES.map((business, index) => (
                <a
                  key={business.href}
                  href={business.href}
                  aria-label={`Jasmine ${business.name}`}
                  className="group flex min-w-0 flex-col overflow-hidden rounded-[1.25rem] border border-[#d9c19a] bg-[#6c101c] text-[#fff9f0] shadow-[0_16px_38px_-24px_rgba(76,34,25,0.55)] transition-[box-shadow,transform] duration-300 hover:shadow-[0_22px_45px_-20px_rgba(76,34,25,0.45)] focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-[#7e0f1b] motion-safe:hover:-translate-y-1"
                >
                  <div className="relative aspect-[3/2] overflow-hidden">
                    <img
                      src={business.image}
                      alt=""
                      width="1536"
                      height="1024"
                      fetchPriority={index === 0 ? 'high' : 'auto'}
                      className="h-full w-full object-cover transition-transform duration-700 motion-safe:group-hover:scale-[1.035] motion-reduce:transition-none"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-[#36170d]/25 via-transparent to-transparent"
                    />
                    <span className="absolute top-4 left-4 rounded-full border border-white/60 bg-[#fff9f0]/95 px-3 py-2 text-[10px] font-semibold tracking-[0.16em] text-[#64101a] uppercase sm:top-5 sm:left-5">
                      Jasmine {index === 0 ? 'Studio' : 'Clinic'}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col px-5 pt-5 pb-5 sm:px-7 sm:pt-6 sm:pb-6">
                    <p className="text-[9px] font-semibold tracking-[0.2em] text-[#e8c98e] uppercase sm:text-[10px]">
                      {business.eyebrow}
                    </p>
                    <h2 className="font-display mt-2 text-[2rem] leading-tight font-medium sm:text-4xl">
                      {business.name}
                    </h2>
                    <p className="mt-2 text-xs leading-6 text-[#f0ddd7] sm:text-sm">
                      {business.text}
                    </p>
                    <div className="mt-4 flex flex-wrap gap-x-3 gap-y-2 text-[10px] text-[#f3dfbe] sm:text-xs">
                      {business.services.map((service, i) => (
                        <span key={service} className="inline-flex items-center gap-3">
                          {i > 0 && (
                            <span
                              aria-hidden="true"
                              className="h-1 w-1 rounded-full bg-[#d2ac67]"
                            />
                          )}
                          {service}
                        </span>
                      ))}
                    </div>
                    <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#d2ac67]/35 pt-4">
                      <span className="text-xs font-semibold tracking-wide sm:text-sm">
                        {business.action}
                      </span>
                      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#f5e6cd] text-[#6c101c] transition-colors group-hover:bg-white">
                        <ArrowUpRight size={20} aria-hidden="true" />
                      </span>
                    </div>
                  </div>
                </a>
              ))}
            </div>
            {isHome && (
              <div className="flex flex-col items-center justify-between gap-3 py-6 sm:flex-row sm:py-7">
                <p className="text-center text-xs text-[#75645c] sm:text-left">
                  Beauty, skin & a little time for yourself.
                </p>
                <a
                  href="#discover"
                  className="inline-flex min-h-11 items-center gap-3 rounded-full px-4 text-sm font-semibold text-[#7e0f1b] transition-colors hover:bg-[#f0e2ce] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7e0f1b]"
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
