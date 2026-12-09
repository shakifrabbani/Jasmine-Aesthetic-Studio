import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Clock, Mail, MapPin, Menu, MessageCircle, Phone, X } from 'lucide-react'
import { STUDIO_BASE } from '@/constants/routes'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import { ErrorBoundary } from '@/components/common/ErrorBoundary'
import { WhatsAppButton } from '@/components/common/WhatsAppButton'
import { cn } from '@/utils/cn'
import { ClinicLogo, GoldenLine } from './brand'
import { CLINIC_NAME, mapsLink, openingHours, socialLinks, useClinicData, whatsappLink } from './clinicData'
import { SocialIcons } from './SocialIcons'

const NAV = [['/', 'Home'], ['/treatments', 'Treatments'], ['/packages', 'Packages'], ['/doctors', 'Doctors'], ['/gallery', 'Gallery'], ['/about', 'About'], ['/contact', 'Contact']]

/** Page title and description, hoisted into <head> by React. */
export function ClinicSeo({ title, description }) {
  return (
    <>
      <title>{title ? `${title} | ${CLINIC_NAME}` : CLINIC_NAME}</title>
      {description && <meta name="description" content={description} />}
    </>
  )
}

export function PrimaryLink({ to, className, children }) {
  return (
    <Link to={to} className={cn('bg-primary hover:bg-primary-hover dark:ring-clinic-gold dark:ring-1 inline-flex items-center justify-center gap-2 rounded-full px-7 py-3 text-sm font-semibold text-white transition-colors', className)}>
      {children}
    </Link>
  )
}

export function ClinicLayout() {
  const { pathname } = useLocation()
  const { clinic } = useClinicData()
  // The phone menu belongs to the page it was opened on: any change of page
  // (a link anywhere, the browser's back button) closes it.
  const [openOn, setOpenOn] = useState(null)
  const open = openOn === pathname
  const setOpen = (value) => setOpenOn((current) => ((typeof value === 'function' ? value(current === pathname) : value) ? pathname : null))

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname])

  const link = ({ isActive }) => cn('text-sm font-medium transition-colors', isActive ? 'text-clinic-gold underline decoration-clinic-gold decoration-1 underline-offset-8' : 'text-[#faf5ec]/90 hover:text-clinic-gold')
  const hours = openingHours(clinic.business_hours)

  return (
    <div className="bg-clinic-page text-clinic-ink flex min-h-screen flex-col transition-colors duration-300">
      <header data-on-dark className="border-clinic-gold sticky top-0 z-50 border-b-2 bg-[#7e0f1b] text-[#faf5ec] shadow-md">
        <div className="mx-auto flex h-[4.625rem] max-w-7xl items-center justify-between gap-3 px-4 sm:px-5 lg:px-8">
          <Link to="/" aria-label={`${CLINIC_NAME} — home`} className="shrink-0"><ClinicLogo onDark className="h-9 w-auto sm:h-11" /></Link>
          <nav className="hidden items-center gap-5 lg:flex xl:gap-7">{NAV.map(([to, label]) => <NavLink key={to} to={to} end={to === '/'} className={link}>{label}</NavLink>)}</nav>
          <div className="flex items-center gap-2">
            <ThemeToggle onDark />
            <Link to="/book" className="hidden rounded-full bg-[#faf5ec] px-5 py-2.5 text-sm font-semibold whitespace-nowrap text-[#7e0f1b] transition-colors hover:bg-[#efddb4] sm:block">Book a Consultation</Link>
            <button type="button" className="p-2 lg:hidden" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen((v) => !v)}>{open ? <X /> : <Menu />}</button>
          </div>
        </div>
        <AnimatePresence>
          {open && (
            <motion.nav initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden lg:hidden">
              <div className="flex flex-col gap-1 border-clinic-gold/40 border-t px-5 py-4">
                {NAV.map(([to, label]) => <NavLink key={to} to={to} end={to === '/'} onClick={() => setOpen(false)} className={({ isActive }) => cn('rounded-lg px-3 py-2.5', isActive ? 'bg-white/15 font-semibold' : 'text-white/85')}>{label}</NavLink>)}
                <Link to="/book" onClick={() => setOpen(false)} className="mt-2 rounded-full bg-[#faf5ec] px-4 py-3 text-center font-semibold text-[#7e0f1b]">Book a Consultation</Link>
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>

      <main className="flex-1"><ErrorBoundary><Outlet /></ErrorBoundary></main>

      <footer data-on-dark className="border-clinic-gold border-t-2 bg-[#45080f] text-[#faf5ec] dark:bg-[#38060c]">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:grid-cols-2 lg:grid-cols-4 lg:px-8">
          <div>
            <ClinicLogo layout="stacked" onDark className="h-auto w-44" />
            <p className="font-script mt-5 text-xl font-medium italic">{clinic.tagline}</p>
            <p className="text-clinic-gold mt-3 text-[10px] font-medium tracking-[0.24em] uppercase">Skin · Aesthetics · Wellness</p>
            {socialLinks(clinic).length > 0 && <SocialIcons links={socialLinks(clinic)} className="mt-6" />}
          </div>
          <FooterColumn title="Clinic">{NAV.slice(1).map(([to, label]) => <Link key={to} to={to} className="hover:text-white">{label}</Link>)}</FooterColumn>
          <FooterColumn title="Contact">
            {clinic.phone && <a href={`tel:${clinic.phone.replace(/[^\d+]/g, '')}`} className="flex gap-2.5 hover:text-white"><Phone size={16} className="mt-0.5 shrink-0" />{clinic.phone}</a>}
            {clinic.email && <a href={`mailto:${clinic.email}`} className="flex gap-2.5 break-all hover:text-white"><Mail size={16} className="mt-0.5 shrink-0" />{clinic.email}</a>}
            {clinic.whatsapp && <a href={whatsappLink(clinic.whatsapp)} target="_blank" rel="noopener noreferrer" className="flex gap-2.5 hover:text-white"><MessageCircle size={16} className="mt-0.5 shrink-0" />WhatsApp {clinic.whatsapp}</a>}
            {(clinic.address || clinic.city) && <a href={mapsLink(clinic)} target="_blank" rel="noopener noreferrer" className="flex gap-2.5 hover:text-white"><MapPin size={16} className="mt-0.5 shrink-0" />{[clinic.address, clinic.city].filter(Boolean).join(', ')}</a>}
            <Link to="/book" className="hover:text-white">Book a consultation</Link>
          </FooterColumn>
          <FooterColumn title={hours.length > 0 ? 'Opening hours' : 'Also by Jasmine'}>
            {hours.map(([day, label]) => <span key={day} className="flex justify-between gap-4"><span className="flex items-center gap-2"><Clock size={13} className="opacity-60" />{day}</span><span>{label}</span></span>)}
            <a href={STUDIO_BASE} className="hover:text-white">Jasmine Aesthetic Studio →</a>
          </FooterColumn>
        </div>
        <p className="border-clinic-gold/30 border-t px-5 py-5 text-center text-xs text-[#ebcfc9]">© {new Date().getFullYear()} {clinic.name}. All rights reserved.</p>
      </footer>
      <WhatsAppButton number={clinic.whatsapp} />
    </div>
  )
}

function FooterColumn({ title, children }) {
  return (
    <div>
      <h2 className="text-clinic-gold text-xs font-semibold tracking-[0.26em] uppercase">{title}</h2>
      <GoldenLine className="mt-3 w-8" />
      <div className="mt-5 flex flex-col gap-3 text-sm text-[#faf5ec]/85">{children}</div>
    </div>
  )
}
