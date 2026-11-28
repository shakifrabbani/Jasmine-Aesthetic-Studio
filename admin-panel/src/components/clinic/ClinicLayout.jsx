import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Bell, Menu, Search, X } from 'lucide-react'
import stackedGold from '@/assets/clinic/logo-stacked-gold.svg'
import symbolGold from '@/assets/clinic/logo-symbol-gold.svg'
import { ProfileMenu } from '@/components/layout/ProfileMenu'
import { WorkspaceTabs } from '@/components/layout/WorkspaceTabs'
import { Alert, LoadingState } from '@/components/ui'
import { useClinicAccess, useClinicLookup, useClinicQuery, useDebounced } from '@/hooks/useClinic'
import { clinicApi } from '@/services/api/clinic'
import { CLINIC_HOME, CLINIC_NAV, clinicPath } from '@/constants/clinic'
import { cn } from '@/utils/cn'

/** The clinic's official logo: gold, for crimson and garnet. 160px is the smallest it may be. */
export function ClinicLockup({ className }) {
  return <img src={stackedGold} alt="Jasmine Skin Clinic" width="600" height="373" draggable="false" className={cn('h-auto select-none', className ?? 'w-40')} />
}

function ClinicSidebar({ can, onNavigate }) {
  return (
    <div className="flex h-full flex-col bg-sidebar bg-linear-to-b from-[#7e0f1b] to-[#45080f] text-white">
      <Link to={CLINIC_HOME} onClick={onNavigate} className="flex shrink-0 justify-center px-4 pt-5 pb-4" aria-label="Skin clinic dashboard">
        <ClinicLockup />
      </Link>
      <nav className="scrollbar-hide flex-1 space-y-5 overflow-y-auto px-3.5 pb-3">
        {CLINIC_NAV.map((section, i) => {
          const items = section.items.filter((item) => can(item.module, item.ability))
          if (items.length === 0) return null
          return (
            <div key={section.title ?? i}>
              {section.title && <p className="mb-1.5 px-3 text-[10px] font-semibold tracking-[0.18em] text-clinic-gold uppercase">{section.title}</p>}
              {items.map(({ label, href, icon: Icon, end }) => (
                <NavLink
                  key={href}
                  to={href}
                  end={end}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    cn('flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors', isActive ? 'bg-white/12 font-semibold text-white ring-1 ring-clinic-gold/60 ring-inset' : 'text-white/85 hover:bg-white/8 hover:text-white')
                  }
                >
                  <Icon size={18} className="shrink-0" />
                  <span className="truncate">{label}</span>
                </NavLink>
              ))}
            </div>
          )
        })}
      </nav>
      <div className="m-3.5 flex shrink-0 items-center gap-3 rounded-xl border border-clinic-gold/40 px-3 py-3">
        <img src={symbolGold} alt="" width="400" height="265" className="h-auto w-12 shrink-0" />
        <span className="font-clinic text-base leading-tight italic">
          Where Science
          <br />
          Meets Radiance
        </span>
      </div>
    </div>
  )
}

/** Ctrl + K: find a patient, or jump to the appointments list. */
function QuickSearch({ can }) {
  const navigate = useNavigate()
  const input = useRef(null)
  const box = useRef(null)
  const [term, setTerm] = useState('')
  const [open, setOpen] = useState(false)
  const search = useDebounced(term.trim(), 300)
  const { data = [] } = useClinicLookup('patients', { search }, open && search.length > 1 && can('patients'))

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        input.current?.focus()
      }
    }
    const onDown = (e) => !box.current?.contains(e.target) && setOpen(false)
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onDown)
    }
  }, [])

  if (!can('patients')) return null
  const go = (path) => {
    setOpen(false)
    setTerm('')
    navigate(path)
  }

  return (
    <div ref={box} className="relative hidden w-full max-w-md lg:block">
      <Search size={17} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-primary" />
      <input
        ref={input}
        value={term}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setTerm(e.target.value)
          setOpen(true)
        }}
        onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
        aria-label="Search patients"
        placeholder="Search patients…  (Ctrl + K)"
        className="h-10 w-full rounded-xl border border-clinic-line bg-white/80 pr-4 pl-11 text-sm text-gray-900 placeholder:text-gray-500 focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
      />
      {open && search.length > 1 && (
        <ul className="absolute z-30 mt-1 w-full rounded-xl border border-gray-200 bg-white py-1 shadow-xl">
          {data.slice(0, 7).map((p) => (
            <li key={p.uuid}>
              <button type="button" onClick={() => go(clinicPath(`patients/${p.uuid}`))} className="flex w-full justify-between gap-3 px-4 py-2 text-left text-sm hover:bg-primary-tint">
                <span className="truncate font-medium">{p.name}</span>
                <span className="shrink-0 text-xs text-gray-500">{p.mrn} · {p.phone}</span>
              </button>
            </li>
          ))}
          {data.length === 0 && <li className="px-4 py-2.5 text-sm text-gray-500">No patient found.</li>}
        </ul>
      )}
    </div>
  )
}

/** The skin clinic's side of the panel, to its own design. */
export function ClinicLayout() {
  const { pathname } = useLocation()
  const { can, isLoading, isError, error } = useClinicAccess()
  const [menuOpen, setMenuOpen] = useState(false)
  const inbox = useClinicQuery('notifications', clinicApi.notifications, { enabled: can('notifications'), refetchInterval: 60 * 1000 })

  useEffect(() => setMenuOpen(false), [pathname])

  // The clinic's palette, for as long as its side of the panel is open.
  useLayoutEffect(() => {
    document.documentElement.dataset.brand = 'clinic'
    return () => delete document.documentElement.dataset.brand
  }, [])

  return (
    <div className="flex h-screen bg-clinic-canvas">
      <aside className="hidden w-64 shrink-0 lg:block">
        <ClinicSidebar can={can} />
      </aside>
      {menuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-black/50" onClick={() => setMenuOpen(false)} />
          <aside className="absolute top-0 left-0 h-full w-64">
            <ClinicSidebar can={can} onNavigate={() => setMenuOpen(false)} />
            <button type="button" aria-label="Close menu" onClick={() => setMenuOpen(false)} className="absolute top-3 right-3 rounded-md p-1 text-white/80 hover:text-white">
              <X size={18} />
            </button>
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-18 shrink-0 items-center gap-3 px-4 sm:px-6">
          <button type="button" onClick={() => setMenuOpen(true)} aria-label="Open menu" className="rounded-md p-2 text-primary hover:bg-white lg:hidden">
            <Menu size={20} />
          </button>
          <QuickSearch can={can} />
          <WorkspaceTabs className="lg:ml-auto" />
          <div className="ml-auto flex items-center gap-1 lg:ml-0">
            {can('notifications') && (
              <Link to={clinicPath('notifications')} className="relative rounded-full p-2 text-primary hover:bg-white" aria-label={`Notifications, ${inbox.data?.unread ?? 0} unread`}>
                <Bell size={21} />
                {inbox.data?.unread > 0 && (
                  <span className="absolute top-0.5 right-0 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-white">{inbox.data.unread > 9 ? '9+' : inbox.data.unread}</span>
                )}
              </Link>
            )}
            <ProfileMenu />
          </div>
        </header>
        <main className="flex-1 overflow-y-auto px-4 pb-8 sm:px-6">
          {isLoading ? (
            <LoadingState message="Opening the skin clinic…" />
          ) : isError ? (
            <Alert variant="danger" title="The skin clinic could not be opened">
              {error.response?.data?.message ?? 'Please check your connection and try again.'}
            </Alert>
          ) : (
            <Outlet />
          )}
        </main>
      </div>
    </div>
  )
}

/** Shows its page only to accounts that have the module. */
export function ClinicModule({ module, ability, children }) {
  const { can, isLoading } = useClinicAccess()
  if (isLoading) return <LoadingState message="Loading…" />
  return can(module, ability) ? children : <Alert variant="warning" title="Not available">Your clinic role does not include this page.</Alert>
}
