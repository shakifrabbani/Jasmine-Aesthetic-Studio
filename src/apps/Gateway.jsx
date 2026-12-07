import { useEffect } from 'react'
import { ArrowDown, ArrowRight } from 'lucide-react'
import { MotionConfig } from 'framer-motion'
import { Discover } from './discover/Discover'
import studioLogo from '@/assets/studio/studio-logo-stacked-gold.svg'
import clinicLogo from '@/assets/clinic/logo-stacked-gold.svg'
import symbol from '@/assets/studio/studio-logo-symbol-crimson.svg'
import { CLINIC_BASE, STUDIO_BASE } from '@/constants/routes'

const BUSINESSES = [
  {
    href: STUDIO_BASE,
    name: 'Aesthetic Studio',
    text: 'Hair, nails, facials and bridal.',
    image: '/hero/jasmine-hero-3.webp',
    // Both pictures stand upright and fill their frame: each is framed on what matters in it.
    focus: 'object-[50%_45%]',
    logo: studioLogo,
  },
  {
    href: CLINIC_BASE,
    name: 'Skin Clinic',
    text: 'Where Science Meets Radiance.',
    image: '/hero/jasmine-clinic-hero.webp',
    focus: 'object-[50%_30%]',
    logo: clinicLogo,
  },
]

/**
 * Card size on a tablet or computer, from the screen: the picture takes the
 * height the heading, the logo block and the margins leave (--chrome, less on
 * a short screen), between 17rem and 38rem, and the card is 4/5 of that wide:
 * close to the pictures' own shape, so they fill it with little cut away.
 * Never wider than half the screen.
 */
const GRID_SIZE = {
  '--pic-h': 'clamp(17rem, calc(100dvh - var(--chrome)), 38rem)',
  '--card-w': 'min(clamp(19.5rem, calc(var(--pic-h) * 0.8), 30rem), calc((100vw - 3.5rem) / 2))',
}

/** The site's front door: choose the studio or the clinic. */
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
        <section
          aria-label="Choose your Jasmine experience"
          className="flex min-h-dvh flex-col items-center justify-center px-5 py-12 sm:py-8"
        >
          <title>
            {isHome ? 'Jasmine — Aesthetic Studio & Skin Clinic' : 'Page not found | Jasmine'}
          </title>
          {!isHome && <meta name="robots" content="noindex" />}
          {isHome && (
            <meta
              name="description"
              content="Explore Jasmine Aesthetic Studio and Skin Clinic in Depalpur. Discover hair, beauty, bridal and skin treatments, meet the team, watch our Shorts and book your visit."
            />
          )}
          <img src={symbol} alt="" width="400" height="265" className="h-20 w-auto sm:h-12" />
          <h1 className="font-display mt-4 text-4xl font-semibold tracking-[0.12em] text-[#7e0f1b] sm:mt-2 sm:text-3xl">
            JASMINE
          </h1>
          <p className="font-script mt-2 text-2xl text-[#574e50] italic sm:mt-1 sm:text-xl">
            {isHome
              ? 'Where would you like to go?'
              : 'That page was not found. Where would you like to go?'}
          </p>
          <span aria-hidden="true" className="mt-5 flex items-center gap-3 sm:mt-3">
            <span className="h-px w-16 bg-[#d2ac67]" />
            <span className="h-2 w-2 rotate-45 bg-[#d2ac67]" />
            <span className="h-px w-16 bg-[#d2ac67]" />
          </span>
          <div
            style={GRID_SIZE}
            className="mt-10 grid w-full max-w-4xl gap-6 [--chrome:25.75rem] sm:mt-6 sm:flex sm:w-auto sm:max-w-none sm:justify-center"
          >
            {BUSINESSES.map((b) => (
              <a
                key={b.href}
                href={b.href}
                aria-label={`Jasmine ${b.name}`}
                className="group flex flex-col overflow-hidden rounded-t-[12rem] rounded-b-md border border-[#d2ac67] bg-[#7e0f1b] text-[#faf5ec] shadow-[0_24px_60px_-24px_rgba(28,19,21,0.6)] sm:w-[var(--card-w)] sm:shrink-0"
              >
                {/* The picture fills its frame, upright like the picture itself: on a
                phone 4:5, on a wider screen as tall as the screen allows. */}
                <span className="relative block aspect-[4/5] overflow-hidden sm:aspect-auto sm:h-[var(--pic-h)]">
                  <img
                    src={b.image}
                    alt=""
                    className={`absolute inset-0 h-full w-full object-cover ${b.focus} transition-transform duration-700 group-hover:scale-105`}
                  />
                </span>
                {/* The logo on its own colour, never on the picture. */}
                <span className="flex flex-1 flex-col items-center border-t border-[#d2ac67] px-7 py-6 text-center sm:py-4">
                  <img
                    src={b.logo}
                    alt=""
                    width="600"
                    height="370"
                    className="h-auto w-40 sm:w-32"
                  />
                  <span className="font-script mt-3 block text-xl text-[#efddb4] italic sm:mt-2 sm:text-lg">
                    {b.text}
                  </span>
                  <span className="mt-4 inline-flex items-center gap-2 text-xs font-semibold tracking-[0.26em] uppercase sm:mt-2.5">
                    Enter{' '}
                    <ArrowRight
                      size={14}
                      className="transition-transform group-hover:translate-x-1"
                    />
                  </span>
                </span>
              </a>
            ))}
          </div>
          {isHome && (
            <a
              href="#discover"
              className="mt-8 inline-flex items-center gap-3 rounded-full border border-[#d2ac67] px-6 py-3 text-sm font-semibold text-[#7e0f1b] transition-colors hover:bg-[#f0e2ce]"
            >
              Or explore all of Jasmine <ArrowDown size={17} />
            </a>
          )}
        </section>
        {isHome && <Discover />}
      </main>
    </MotionConfig>
  )
}
