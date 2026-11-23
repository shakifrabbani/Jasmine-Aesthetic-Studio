import { CalendarClock, HandCoins, LogOut, MonitorPlay, Settings, ShoppingBag, Sparkles, Store } from 'lucide-react'
import { useSession } from '../../providers/SessionContext'
import { useTabs } from '../../providers/TabsContext'
import { useSync } from '../../providers/SyncContext'
import { useRegister } from '../../providers/RegisterContext'
import { isEmptyCart } from '../../lib/tabs'
import { BrandLogo } from '../brand/BrandMark'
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

/**
 * The till's left rail: brand + which branch this till is, the three
 * screens, and the account card (till settings, sign out). The number of
 * open bills rides on "Services" so a half-built bill is never forgotten
 * while checking an appointment. Tapping the logo turns the screen to the client
 * (the screensaver) — e.g. to show deals while they wait — without waiting
 * for the idle timer; the bill underneath is kept.
 */
export function PosSidebar({ active, onNavigate, onOpenSettings, onShowClientScreen }) {
  const { branch, user, logout } = useSession()
  const { tabs } = useTabs()
  const { status } = useSync()
  const register = useRegister()
  const openBills = tabs.filter((tab) => !isEmptyCart(tab.cart)).length

  // Unsynced sales stay on this till (they sync when a login of this branch signs in again).
  const signOut = () => {
    const waiting = status.pending + status.needsReconciliation
    if (waiting > 0 && !window.confirm(`${waiting} transaction${waiting === 1 ? ' is' : 's are'} not on the server yet. They stay on this till and sync when a POS login of this branch signs in again. Sign out?`)) return
    logout()
  }

  return (
    <nav className="flex h-full w-64 shrink-0 flex-col bg-sidebar text-white">
      <div className="px-5 pb-4 pt-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onShowClientScreen}
            aria-label="Show the client screen"
            title="Show the client screen"
            className="group relative shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <BrandLogo surface="dark" className="h-16 w-16 transition-transform duration-200 group-hover:scale-105 group-active:scale-95" />
            <span className="absolute -right-1 -bottom-1 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-white shadow-lg ring-2 ring-sidebar">
              <MonitorPlay size={12} />
            </span>
          </button>
          <div className="min-w-0 leading-tight">
            <p className="truncate font-display text-lg font-semibold">Branch POS</p>
            <p className="text-[10px] uppercase tracking-[0.24em] text-white/50">Jasmine Aesthetic Studio</p>
          </div>
        </div>

        <div className="mt-5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/45">Branch</p>
          <p className="mt-0.5 truncate font-semibold">{branch?.name}</p>
          <p className="truncate text-xs text-white/55">{[branch?.code, branch?.city].filter(Boolean).join(' · ')}</p>
        </div>

        {!isDesktop && (
          <p className="mt-3 rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-[11px] leading-snug text-primary-soft">
            Browser preview — the installed Windows app works the same, and prints receipts straight to the till printer.
          </p>
        )}
      </div>

      <div className="scrollbar-hide flex-1 space-y-1 overflow-y-auto px-3">
        {NAV.map(({ key, label, icon: Icon }) => {
          const isActive = active === key
          return (
            <button
              key={key}
              type="button"
              onClick={() => onNavigate(key)}
              className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left text-[15px] font-medium transition-colors ${
                isActive ? 'bg-primary text-white shadow-lg shadow-primary/25' : 'text-white/70 hover:bg-sidebar-hover hover:text-white'
              }`}
            >
              <Icon size={19} className="shrink-0" />
              <span className="flex-1 truncate">{label}</span>
              {key === 'sale' && openBills > 0 && (
                <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${isActive ? 'bg-white text-primary-text' : 'bg-primary text-white'}`}>{openBills}</span>
              )}
              {key === 'counter' && register.available && (
                <span className={`h-2 w-2 rounded-full ${register.session ? 'bg-success' : 'bg-warning'}`} title={register.session ? 'Open' : 'Not open'} />
              )}
            </button>
          )
        })}
      </div>

      <div className="space-y-2 border-t border-white/10 p-3">
        <div className="flex items-center gap-3 rounded-xl bg-white/5 px-3 py-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold">{initials(user?.name)}</span>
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
