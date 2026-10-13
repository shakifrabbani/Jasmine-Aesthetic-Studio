import { NavLink } from 'react-router-dom'
import { useSelector, useDispatch } from 'react-redux'
import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import { closeMobileSidebar } from '@/features/ui/uiSlice'
import { BrandLogo, BrandWordmark } from '@/components/brand/BrandMark'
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
  const globalPages = [ROUTES.DASHBOARD, ROUTES.STAFF, ROUTES.CUSTOMERS, ROUTES.APPOINTMENTS, ROUTES.INVOICES, ROUTES.FINANCE, ROUTES.REPORTS, ROUTES.BRANCHES, ROUTES.MY_BRANCH]
  return (
    <nav className="mt-2 space-y-5 px-3 pb-6">
      {sections.map((section) => (
        <div key={section.title}>
          {!collapsed && (
            <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/35">{section.title}</p>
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
                    isActive
                      ? 'bg-primary font-medium text-white shadow-md shadow-primary/25'
                      : 'text-white/70 hover:bg-sidebar-hover hover:text-white',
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

export function Sidebar({ sections }) {
  const dispatch = useDispatch()
  const collapsed = useSelector((state) => state.ui.sidebarCollapsed)
  const mobileOpen = useSelector((state) => state.ui.mobileSidebarOpen)

  return (
    <>
      {/* Desktop */}
      <aside
        className={cn(
          'hidden h-screen shrink-0 flex-col bg-sidebar text-white transition-all duration-200 md:flex',
          collapsed ? 'md:w-20' : 'md:w-64',
        )}
      >
        <div className={cn('flex h-16 shrink-0 items-center', collapsed ? 'justify-center' : 'px-5')}>
          {collapsed ? <BrandLogo surface="dark" className="h-12 w-12" /> : <BrandWordmark surface="dark" />}
        </div>
        {/* Own scroll region — without this, a nav list taller than the
            viewport stretches this whole <aside> past 100vh, and since it's a
            flex sibling of the main content column, that stretches the entire
            page layout with it, leaving a blank gap wherever the shorter
            column runs out of content. */}
        <div className="flex-1 overflow-y-auto">
          <NavSections sections={sections} collapsed={collapsed} />
        </div>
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
              className="absolute left-0 top-0 flex h-full w-64 flex-col bg-sidebar text-white"
            >
              <div className="flex h-16 shrink-0 items-center justify-between px-5">
                <BrandWordmark surface="dark" />
                <button
                  type="button"
                  onClick={() => dispatch(closeMobileSidebar())}
                  className="rounded-md p-1 text-white/70 hover:bg-sidebar-hover hover:text-white"
                  aria-label="Close menu"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto">
                <NavSections sections={sections} collapsed={false} onNavigate={() => dispatch(closeMobileSidebar())} />
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  )
}
