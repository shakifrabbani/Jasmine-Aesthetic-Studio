import { useEffect } from 'react'
import { ArrowRight } from 'lucide-react'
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
    logo: studioLogo,
  },
  {
    href: CLINIC_BASE,
    name: 'Skin Clinic',
    text: 'Where Science Meets Radiance.',
    image: '/hero/jasmine-clinic-hero.webp',
    logo: clinicLogo,
  },
]

/** The site's front door: choose the studio or the clinic. */
export default function Gateway() {
  const isHome = window.location.pathname === '/'
  useEffect(() => {
    document.documentElement.removeAttribute('data-theme')
    document.head.querySelectorAll('[data-seo-static]').forEach((tag) => tag.remove())
  }, [])

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#faf5ec] px-5 py-12 text-[#1c1315]">
      <title>
        {isHome ? 'Jasmine — Aesthetic Studio & Skin Clinic' : 'Page not found | Jasmine'}
      </title>
      {!isHome && <meta name="robots" content="noindex" />}
      <img src={symbol} alt="" width="400" height="265" className="h-20 w-auto" />
      <h1 className="font-display mt-4 text-4xl font-semibold tracking-[0.12em] text-[#7e0f1b]">
        JASMINE
      </h1>
      <p className="font-script mt-2 text-2xl text-[#574e50] italic">
        {isHome
          ? 'Where would you like to go?'
          : 'That page was not found. Where would you like to go?'}
      </p>
      <span aria-hidden="true" className="mt-5 flex items-center gap-3">
        <span className="h-px w-16 bg-[#d2ac67]" />
        <span className="h-2 w-2 rotate-45 bg-[#d2ac67]" />
        <span className="h-px w-16 bg-[#d2ac67]" />
      </span>
      <div className="mt-10 grid w-full max-w-4xl gap-6 sm:grid-cols-2">
        {BUSINESSES.map((b) => (
          <a
            key={b.href}
            href={b.href}
            aria-label={`Jasmine ${b.name}`}
            className="group flex flex-col overflow-hidden rounded-t-[12rem] rounded-b-md border border-[#d2ac67] bg-[#7e0f1b] text-[#faf5ec] shadow-[0_24px_60px_-24px_rgba(28,19,21,0.6)]"
          >
            <span className="relative block h-60 overflow-hidden sm:h-72">
              <img
                src={b.image}
                alt=""
                className="absolute inset-0 h-full w-full object-cover object-top transition-transform duration-700 group-hover:scale-105"
              />
            </span>
            {/* The logo on its own colour, never on the picture. */}
            <span className="flex flex-1 flex-col items-center border-t border-[#d2ac67] px-7 py-7 text-center">
              <img src={b.logo} alt="" width="600" height="370" className="h-auto w-44" />
              <span className="font-script mt-3 block text-xl text-[#efddb4] italic">{b.text}</span>
              <span className="mt-4 inline-flex items-center gap-2 text-xs font-semibold tracking-[0.26em] uppercase">
                Enter{' '}
                <ArrowRight size={14} className="transition-transform group-hover:translate-x-1" />
              </span>
            </span>
          </a>
        ))}
      </div>
    </main>
  )
}
