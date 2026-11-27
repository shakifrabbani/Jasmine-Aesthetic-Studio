import { NavLink } from 'react-router-dom'
import { useSelector, useDispatch } from 'react-redux'
import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import { closeMobileSidebar } from '@/features/ui/uiSlice'
import { BrandLockup, BrandLogo } from '@/components/brand/BrandMark'
import { useRole } from '@/hooks/useRole'
import { selectBranch } from '@/features/branch/branchSlice'
import { ROUTES } from '@/constants/routes'
import { cn } from '@/utils/cn'

/**
 * `sections` is [{ title, items: [{ label, href, icon }] }] — grouped so a
 * 30+ item menu stays scannable (Branches / Operations / Catalogue / ...).
 * Section titles collapse away with the rail.
 */
function NavSections({ sections, collapsed, onNavigate }) {
  const dispatch = useDispatch()
  const { isSuperAdmin } = useRole()
  const globalPages = [
    ROUTES.DASHBOARD,
    ROUTES.STAFF,
    ROUTES.CUSTOMERS,
    ROUTES.APPOINTMENTS,
    ROUTES.INVOICES,
    ROUTES.FINANCE,
    ROUTES.REPORTS,
    ROUTES.BRANCHES,
    ROUTES.MY_BRANCH,
  ]
  return (
    <nav className="space-y-5 px-3.5 pb-3">
      {sections.map((section) => (
        <div key={section.title}>
          {!collapsed && (
            <p className="text-clinic-gold mb-1.5 px-3 text-[10px] font-semibold tracking-[0.18em] uppercase">
              {section.title}
            </p>
          )}
          <div className="space-y-0.5">
            {section.items.map((item) => (
              <NavLink
                key={item.href}
                to={item.href}
                end={item.href === '/'}
                onClick={() => {
                  if (isSuperAdmin && globalPages.includes(item.href)) dispatch(selectBranch(null))
                  onNavigate?.()
                }}
                title={collapsed ? item.label : undefined}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors',
                    collapsed && 'justify-center',
                    // Active: a gold-edged glass pill, as in the clinic's rail.
                    isActive
                      ? 'ring-clinic-gold/60 bg-white/12 font-semibold text-white ring-1 ring-inset'
                      : 'text-white/85 hover:bg-white/8 hover:text-white',
                  )
                }
              >
                <item.icon size={18} className="shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </NavLink>
            ))}
          </div>
        </div>
      ))}
    </nav>
  )
}

/** The gold symbol and the studio's line, at the foot of the rail, as the clinic's. */
function SidebarMotto() {
  return (
    <div className="border-clinic-gold/40 m-3.5 flex shrink-0 items-center gap-3 rounded-xl border px-3 py-3">
      <BrandLogo surface="dark" className="h-8" />
      <span className="font-clinic text-base leading-tight italic">
        Hair, Nails,
        <br />
        Facials &amp; Bridal
      </span>
    </div>
  )
}

export function Sidebar({ sections }) {
  const dispatch = useDispatch()
  const collapsed = useSelector((state) => state.ui.sidebarCollapsed)
  const mobileOpen = useSelector((state) => state.ui.mobileSidebarOpen)

  return (
    <>
      {/* Desktop */}
      <aside
        className={cn(
          'bg-sidebar hidden h-screen shrink-0 flex-col bg-linear-to-b from-[#7e0f1b] to-[#45080f] text-white transition-all duration-200 md:flex',
          collapsed ? 'md:w-20' : 'md:w-64',
        )}
      >
        <div className={cn('flex shrink-0 justify-center', collapsed ? 'py-5' : 'px-4 pt-5 pb-4')}>
          {collapsed ? <BrandLogo surface="dark" className="h-9" /> : <BrandLockup />}
        </div>
        {/* Own scroll region — without this, a nav list taller than the
            viewport stretches this whole <aside> past 100vh, and since it's a
            flex sibling of the main content column, that stretches the entire
            page layout with it, leaving a blank gap wherever the shorter
            column runs out of content. */}
        <div className="scrollbar-hide flex-1 overflow-y-auto">
          <NavSections sections={sections} collapsed={collapsed} />
        </div>
        {!collapsed && <SidebarMotto />}
      </aside>

      {/* Mobile overlay */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 md:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/50"
              onClick={() => dispatch(closeMobileSidebar())}
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'tween', duration: 0.2 }}
              className="bg-sidebar absolute top-0 left-0 flex h-full w-64 flex-col bg-linear-to-b from-[#7e0f1b] to-[#45080f] text-white"
            >
              <div className="relative flex shrink-0 justify-center px-4 pt-5 pb-4">
                <BrandLockup />
                <button
                  type="button"
                  onClick={() => dispatch(closeMobileSidebar())}
                  className="hover:bg-sidebar-hover absolute top-3 right-3 rounded-md p-1 text-white/70 hover:text-white"
                  aria-label="Close menu"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="scrollbar-hide flex-1 overflow-y-auto">
                <NavSections
                  sections={sections}
                  collapsed={false}
                  onNavigate={() => dispatch(closeMobileSidebar())}
                />
              </div>
              <SidebarMotto />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  )
}
