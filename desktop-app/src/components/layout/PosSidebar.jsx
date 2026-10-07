import { CalendarClock, LogOut, Settings, ShoppingBag, Sparkles } from 'lucide-react'
import { useSession } from '../../providers/SessionContext'
import { useCart } from '../../providers/CartContext'
import { BrandMark } from '../brand/BrandMark'
import { initials } from '../../lib/format'

// The till does three things — sell services, sell deals & packages, and run
// the day's appointments. Sales history, invoices, expenses, the team and the
// branch itself are the Branch Admin's, in the web admin panel.
export const NAV = [
  { key: 'sale', label: 'Services', icon: ShoppingBag },
  { key: 'deals', label: 'Deals & Packages', icon: Sparkles },
  { key: 'appointments', label: 'Appointments', icon: CalendarClock },
]

/**
 * The till's left rail: brand + which branch this till is, the three
 * screens, and the account card (till settings, sign out). The cart count
 * rides on "Services" so a half-built bill is never forgotten while
 * checking an appointment.
 */
export function PosSidebar({ active, onNavigate, onOpenSettings }) {
  const { branch, user, logout } = useSession()
  const { lines } = useCart()

  return (
    <nav className="flex h-full w-64 shrink-0 flex-col bg-sidebar text-white">
      <div className="px-5 pb-4 pt-6">
        <div className="flex items-center gap-3">
          <BrandMark />
          <div className="min-w-0 leading-tight">
            <p className="truncate font-display text-lg font-semibold">
              Trending <span className="text-primary">Nail Bar</span>
            </p>
            <p className="text-[10px] uppercase tracking-[0.24em] text-white/50">Branch POS</p>
          </div>
        </div>

        <div className="mt-5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/45">Branch</p>
          <p className="mt-0.5 truncate font-semibold">{branch?.name}</p>
          <p className="truncate text-xs text-white/55">{[branch?.code, branch?.city].filter(Boolean).join(' · ')}</p>
        </div>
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
              {key === 'sale' && lines.length > 0 && (
                <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${isActive ? 'bg-white text-primary-text' : 'bg-primary text-white'}`}>{lines.length}</span>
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
          <button type="button" onClick={logout} className="rounded-lg p-2 text-white/60 hover:bg-white/10 hover:text-white" aria-label="Sign out" title="Sign out">
            <LogOut size={17} />
          </button>
        </div>
      </div>
    </nav>
  )
}
