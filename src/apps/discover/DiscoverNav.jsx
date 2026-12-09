import { useEffect, useRef, useState } from 'react'
import { Menu, X } from 'lucide-react'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import { ClinicLogo } from '@/skinclinic/brand'

/** The shared Jasmine entrance uses the same maroon header as both businesses. */
export function DiscoverNav({ links }) {
  const [open, setOpen] = useState(false)
  const menuButton = useRef(null)

  useEffect(() => {
    if (!open) return
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setOpen(false)
        menuButton.current?.focus()
      }
    }
    const desktop = window.matchMedia('(min-width: 1280px)')
    const closeOnDesktop = (event) => {
      if (event.matches) setOpen(false)
    }
    document.addEventListener('keydown', closeOnEscape)
    desktop.addEventListener('change', closeOnDesktop)
    return () => {
      document.removeEventListener('keydown', closeOnEscape)
      desktop.removeEventListener('change', closeOnDesktop)
    }
  }, [open])

  const focus =
    'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-clinic-gold'
  const visit = `rounded-full bg-[#faf5ec] px-5 py-2.5 text-sm font-semibold whitespace-nowrap text-[#7e0f1b] transition-colors hover:bg-[#efddb4] ${focus}`

  return (
    <header
      data-on-dark
      className="border-clinic-gold sticky top-0 z-50 border-b-2 bg-[#7e0f1b] text-[#faf5ec] shadow-md"
    >
      <div className="mx-auto flex h-[4.625rem] max-w-7xl items-center justify-between gap-3 px-4 sm:px-5 lg:px-8">
        <a
          href="#discover"
          aria-label="Discover Jasmine"
          onClick={() => setOpen(false)}
          className={`flex shrink-0 items-center gap-2 ${focus}`}
        >
          <ClinicLogo layout="symbol" onDark className="h-8 w-auto sm:h-10" />
          <span className="text-clinic-gold">
            <span className="font-display block text-xl leading-none tracking-wider sm:text-2xl">
              JASMINE
            </span>
            <span className="mt-1 block text-[9px] tracking-[0.12em] uppercase sm:text-[10px]">
              Studio & Skin Clinic
            </span>
          </span>
        </a>
        <nav aria-label="Explore Jasmine" className="hidden items-center gap-5 xl:flex">
          {links.map(([href, name]) => (
            <a
              key={href}
              href={href}
              className={`hover:text-clinic-gold py-2 text-base font-medium whitespace-nowrap text-[#faf5ec]/90 transition-colors hover:underline hover:underline-offset-8 ${focus}`}
            >
              {name}
            </a>
          ))}
        </nav>
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <ThemeToggle onDark className={`h-11 w-11 ${focus}`} />
          <a href="#discover-visit" className={`hidden sm:block ${visit}`}>
            Plan a visit
          </a>
          <button
            ref={menuButton}
            type="button"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            aria-controls="discover-mobile-nav"
            onClick={() => setOpen((value) => !value)}
            className={`inline-flex h-11 w-11 items-center justify-center rounded-full hover:bg-white/10 xl:hidden ${focus}`}
          >
            {open ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>
      <nav
        id="discover-mobile-nav"
        aria-label="Explore Jasmine mobile"
        hidden={!open}
        className="border-clinic-gold/40 max-h-[calc(100dvh-4.625rem)] overflow-y-auto border-t xl:hidden"
      >
        <div className="mx-auto flex max-w-7xl flex-col gap-1 px-5 py-4">
          {links.map(([href, name]) => (
            <a
              key={href}
              href={href}
              onClick={() => setOpen(false)}
              className={`hover:text-clinic-gold rounded-lg px-3 py-3 text-base font-medium hover:bg-white/10 ${focus}`}
            >
              {name}
            </a>
          ))}
          <a
            href="#discover-visit"
            onClick={() => setOpen(false)}
            className={`mt-2 text-center ${visit}`}
          >
            Plan a visit
          </a>
        </div>
      </nav>
    </header>
  )
}
