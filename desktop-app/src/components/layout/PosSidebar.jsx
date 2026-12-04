import { CalendarClock, FileText, HandCoins, LogOut, MonitorPlay, Settings, ShoppingBag, Sparkles, Store } from 'lucide-react'
import { clinicApi } from '../../api/clinicApi'
import { posApi } from '../../api/posApi'
import { usePolling } from '../../hooks/usePolling'
import { localDateIso } from '../../lib/format'
import { useClinic } from '../../providers/ClinicContext'
import { useSession } from '../../providers/SessionContext'
import { useTabs } from '../../providers/TabsContext'
import { useSync } from '../../providers/SyncContext'
import { useRegister } from '../../providers/RegisterContext'
import { isEmptyCart } from '../../lib/tabs'
import { BrandLogo, BrandName } from '../brand/BrandMark'
import { initials } from '../../lib/format'
import { isDesktop } from '../../lib/platform'

// The till sells services and deals & packages, runs the day's appointments,
// takes payment on bills still owed, and runs its counter (Day Open → Counter
// Close). Sales history, invoices, expenses, the team and the branch itself
// are the Branch Admin's, in the web admin panel.
export const NAV = [
  { key: 'sale', label: 'Services', icon: ShoppingBag },
  { key: 'deals', label: 'Deals & Packages', icon: Sparkles },
  { key: 'appointments', label: 'Appointments', icon: CalendarClock },
  { key: 'pending', label: 'Pending bills', icon: HandCoins },
  { key: 'counter', label: 'Counter', icon: Store },
]

// The skin clinic's side, for a POS login the Super Admin allowed the clinic:
// laid out as the Studio's (its first screen is the sale, under the same icon).
const CLINIC_NAV = [
  { key: 'bill', label: 'Treatments', icon: ShoppingBag },
  { key: 'appointments', label: 'Appointments', icon: CalendarClock },
  { key: 'invoices', label: 'Invoices', icon: FileText },
]

/** Studio | Skin Clinic, like the tabs in the admin panel. */
function WorkspaceSwitch({ workspace, onSwitch }) {
  return (
    <div className="mt-5 grid grid-cols-2 gap-1 rounded-xl bg-black/25 p-1" role="tablist" aria-label="Business">
      {[
        ['studio', 'Studio'],
        ['clinic', 'Skin Clinic'],
      ].map(([value, label]) => (
        <button
          key={value}
          type="button"
          role="tab"
          aria-selected={workspace === value}
          onClick={() => onSwitch(value)}
          className={`rounded-lg px-2 py-2 text-[13px] font-semibold transition-colors ${workspace === value ? 'bg-white text-primary shadow' : 'text-white/70 hover:text-white'}`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

/**
 * The till's left rail: brand + which branch this till is, the three
 * screens, and the account card (till settings, sign out). The number of
 * open bills rides on "Services" so a half-built bill is never forgotten
 * while checking an appointment. Tapping the logo turns the screen to the client
 * (the screensaver) — e.g. to show deals while they wait — without waiting
 * for the idle timer; the bill underneath is kept.
 */
export function PosSidebar({ active, onNavigate, onOpenSettings, onShowClientScreen, workspace = 'studio', onSwitchWorkspace }) {
  const { branch, user, logout, clinic } = useSession()
  const isClinic = workspace === 'clinic'
  const nav = isClinic ? CLINIC_NAV : NAV
  const { tabs } = useTabs()
  const { status } = useSync()
  const register = useRegister()
  const openBills = tabs.filter((tab) => !isEmptyCart(tab.cart)).length
  // The clinic's bill (one at a time) shows as one open bill, as the Studio's do.
  // How many clinic bill tabs hold a bill, as the Studio's open bills.
  const clinicBills = useClinic()?.tabs?.openBills ?? 0
  // Booking requests waiting to be confirmed, from today on, for the business on screen: a website
  // booking shows on Appointments within a minute, whatever screen the till is on.
  const waiting = usePolling(
    (options) =>
      isClinic ? clinicApi.waitingRequests(localDateIso()) : posApi.appointments(branch?.uuid, { date_from: localDateIso(), 'filter[status]': 'pending' }, options),
    [workspace, branch?.uuid],
    60000,
  )
  const waitingCount = waiting.data?.length ?? 0

  // Unsynced sales stay on this till (they sync when a login of this branch signs in again).
  const signOut = () => {
    const waiting = status.pending + status.needsReconciliation
    if (waiting > 0 && !window.confirm(`${waiting} transaction${waiting === 1 ? ' is' : 's are'} not on the server yet. They stay on this till and sync when a POS login of this branch signs in again. Sign out?`)) return
    logout()
  }

  // The website's header band: crimson with a Lotus Gold edge, the gold logo and gold small caps.
  return (
    <nav className="flex h-full w-64 shrink-0 flex-col border-r border-gold/50 bg-sidebar text-white max-[1199px]:w-56">
      <div className="px-5 pb-4 pt-6 max-[1199px]:px-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onShowClientScreen}
            aria-label="Show the client screen"
            title="Show the client screen"
            className="group relative shrink-0 rounded-xl p-1 outline-none focus-visible:ring-2 focus-visible:ring-primary-light"
          >
            <BrandLogo surface="dark" className="h-12 transition-transform duration-200 group-hover:scale-105 group-active:scale-95" />
            <span className="absolute -right-1.5 -bottom-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-white text-primary shadow-lg ring-2 ring-sidebar">
              <MonitorPlay size={12} />
            </span>
          </button>
          <div className="min-w-0">
            <BrandName surface="dark" size="sm" business={isClinic ? 'SKIN CLINIC' : undefined} />
            <p className="mt-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-primary-light">{isClinic ? 'Counter POS' : 'Branch POS'}</p>
          </div>
        </div>

        {clinic && onSwitchWorkspace && <WorkspaceSwitch workspace={workspace} onSwitch={onSwitchWorkspace} />}

        <div className="mt-3 rounded-xl border border-white/10 bg-white/5 px-3.5 py-3">
          {isClinic ? (
            <>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/45">Clinic</p>
              <p className="mt-0.5 truncate font-semibold">{clinic?.name || 'Jasmine Skin Clinic'}</p>
              <p className="truncate text-xs text-white/55">{clinic?.city || 'Online only'}</p>
            </>
          ) : (
            <>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/45">Branch</p>
              <p className="mt-0.5 truncate font-semibold">{branch?.name}</p>
              <p className="truncate text-xs text-white/55">{[branch?.code, branch?.city].filter(Boolean).join(' · ')}</p>
            </>
          )}
        </div>

        {!isDesktop && (
          <p className="mt-3 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-[11px] leading-snug text-primary-light">
            Browser preview — the installed Windows app works the same, and prints receipts straight to the till printer.
          </p>
        )}
      </div>

      <div className="scrollbar-hide flex-1 space-y-1 overflow-y-auto px-3">
        {nav.map(({ key, label, icon: Icon }) => {
          const isActive = active === key
          return (
            <button
              key={key}
              type="button"
              onClick={() => onNavigate(key)}
              className={`flex w-full items-center gap-3 rounded-full px-4 py-3 text-left text-[15px] font-medium transition-colors ${
                // White pill + crimson text: a crimson pill would vanish into the crimson rail.
                isActive ? 'bg-white text-primary shadow-lg shadow-black/20' : 'text-white/75 hover:bg-sidebar-hover hover:text-white'
              }`}
            >
              <Icon size={19} className="shrink-0" />
              <span className="flex-1 truncate">{label}</span>
              {((!isClinic && key === 'sale' && openBills > 0) || (isClinic && key === 'bill' && clinicBills > 0)) && (
                <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${isActive ? 'bg-primary text-white' : 'bg-primary-light text-sidebar'}`}>{isClinic ? clinicBills : openBills}</span>
              )}
              {key === 'appointments' && waitingCount > 0 && (
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-bold ${isActive ? 'bg-warning text-white' : 'bg-warning-tint text-warning'}`}
                  title={`${waitingCount} booking request${waitingCount === 1 ? '' : 's'} waiting to be confirmed`}
                >
                  {waitingCount}
                </span>
              )}
              {!isClinic && key === 'counter' && register.available && (
                <span className={`h-2 w-2 rounded-full ${register.session ? 'bg-success' : 'bg-warning'}`} title={register.session ? 'Open' : 'Not open'} />
              )}
            </button>
          )
        })}
      </div>

      <div className="space-y-2 border-t border-white/10 p-3">
        <div className="flex items-center gap-3 rounded-xl bg-white/5 px-3 py-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-light text-xs font-bold text-sidebar">{initials(user?.name)}</span>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-sm font-semibold">{user?.name}</p>
            <p className="truncate text-[11px] text-white/50">{user?.role_label}</p>
          </div>
          <button type="button" onClick={onOpenSettings} className="rounded-lg p-2 text-white/60 hover:bg-white/10 hover:text-white" aria-label="Till settings" title="Till settings (printer)">
            <Settings size={17} />
          </button>
          <button type="button" onClick={signOut} className="rounded-lg p-2 text-white/60 hover:bg-white/10 hover:text-white" aria-label="Sign out" title="Sign out">
            <LogOut size={17} />
          </button>
        </div>
      </div>
    </nav>
  )
}
