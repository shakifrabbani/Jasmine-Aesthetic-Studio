import { Outlet, useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  User,
  Sparkles,
  FolderTree,
  Users,
  UserRound,
  CalendarClock,
  Images,
  Quote,
  Star,
  BadgePercent,
  BookOpen,
  HelpCircle,
  FolderOpen,
  FileSpreadsheet,
  Wallet,
  Receipt,
  BarChart3,
  GalleryHorizontal,
  Info,
  ThumbsUp,
  LayoutGrid,
  Link2,
  Globe,
  Search,
  MonitorSmartphone,
  Store,
  ShieldCheck,
  Hand,
  KeyRound,
  TicketPercent,
  Package,
} from 'lucide-react'
import { Sidebar } from '@/components/layout/Sidebar'
import { Topbar } from '@/components/layout/Topbar'
import { Footer } from '@/components/layout/Footer'
import { ROUTES } from '@/constants/routes'
import { ROLES } from '@/constants/roles'
import { useRole } from '@/hooks/useRole'
import { useBranchFocus } from '@/hooks/useBranches'

/**
 * Super Admin navigation. "Operations" pages are branch-scoped — they follow
 * the branch switcher in the top bar; "Catalogue", "Marketing" and "Website"
 * are shared by every branch.
 */
const SUPER = [ROLES.SUPER_ADMIN]
const BRANCH = [ROLES.BRANCH_ADMIN]

// `roles` limits a section or item to those roles; no `roles` = everyone in
// this panel (Super Admin and Branch Admin — the API scopes the data).
// `when(ctx)` further limits it to a state — ctx.branch is the branch the
// Super Admin has open (null on "All branches"). A `title` may be a function
// of ctx too.
const branchOpen = (ctx) => Boolean(ctx.branch)
const allBranches = (ctx) => !ctx.branch
const NAV_SECTIONS = [
  {
    title: 'Overview',
    items: [
      {
        label: 'Dashboard',
        href: ROUTES.DASHBOARD,
        icon: LayoutDashboard,
        roles: SUPER,
      },
      // A Branch Admin's home is their till's dashboard (PosDashboardPage).
      { label: 'POS Dashboard', href: ROUTES.DASHBOARD, icon: LayoutDashboard, roles: BRANCH },
    ],
  },
  {
    // A branch the Super Admin opened: the same pages its Branch Admin has
    // under "My Branch", plus that branch's POS dashboard as home.
    title: (ctx) => ctx.branch.name,
    roles: SUPER,
    when: branchOpen,
    items: [
      { label: 'Services & Deals', href: ROUTES.BRANCH_MENU, icon: Hand },
      { label: 'POS Logins & App', href: ROUTES.POS_LOGINS, icon: KeyRound },
      { label: 'POS Sales', href: ROUTES.KIOSK, icon: MonitorSmartphone },
    ],
  },
  {
    title: 'Branches',
    roles: SUPER,
    items: [
      { label: 'Branch Details', href: ROUTES.MY_BRANCH, icon: Store },
      { label: 'Branches', href: ROUTES.BRANCHES, icon: Store },
      { label: 'Branch Admins', href: ROUTES.BRANCH_ADMINS, icon: ShieldCheck },
      { label: 'Branch Menus', href: ROUTES.BRANCH_MENU, icon: Hand, when: allBranches },
      { label: 'POS Logins', href: ROUTES.POS_LOGINS, icon: KeyRound, when: allBranches },
      { label: 'POS Sales', href: ROUTES.KIOSK, icon: MonitorSmartphone, when: allBranches },
    ],
  },
  {
    title: 'My Branch',
    roles: BRANCH,
    items: [
      { label: 'Branch Details', href: ROUTES.MY_BRANCH, icon: Store },
      { label: 'Services & Deals', href: ROUTES.BRANCH_MENU, icon: Hand },
      { label: 'POS Logins & App', href: ROUTES.POS_LOGINS, icon: KeyRound },
      { label: 'POS Sales', href: ROUTES.KIOSK, icon: MonitorSmartphone },
      { label: 'Coupons', href: ROUTES.COUPONS, icon: TicketPercent },
    ],
  },
  {
    title: 'Operations',
    items: [
      { label: 'Appointments', href: ROUTES.APPOINTMENTS, icon: CalendarClock },
      { label: 'Staff', href: ROUTES.STAFF, icon: Users },
      { label: 'Products', href: ROUTES.PRODUCTS, icon: Package },
      { label: 'Customers', href: ROUTES.CUSTOMERS, icon: UserRound },
      { label: 'Finance', href: ROUTES.FINANCE, icon: Wallet },
      { label: 'Invoices', href: ROUTES.INVOICES, icon: FileSpreadsheet },
      { label: 'Expenses', href: ROUTES.EXPENSES, icon: Receipt },
      { label: 'Reports', href: ROUTES.REPORTS, icon: BarChart3 },
    ],
  },
  {
    title: 'Salon Menu (website)',
    roles: SUPER,
    items: [
      { label: 'Services', href: ROUTES.SERVICES, icon: Hand },
      { label: 'Deals & Packages', href: ROUTES.DEALS, icon: Sparkles },
      { label: 'Categories', href: ROUTES.CATEGORIES, icon: FolderTree },
    ],
  },
  {
    title: 'Marketing',
    roles: SUPER,
    items: [
      { label: 'Promotions', href: ROUTES.PROMOTIONS, icon: BadgePercent },
      { label: 'Testimonials', href: ROUTES.TESTIMONIALS, icon: Quote },
      { label: 'Reviews', href: ROUTES.REVIEWS, icon: Star },
      { label: 'Gallery', href: ROUTES.GALLERY, icon: Images },
      { label: 'Blog', href: ROUTES.BLOG, icon: BookOpen },
      { label: 'FAQs', href: ROUTES.FAQS, icon: HelpCircle },
      { label: 'Media Library', href: ROUTES.MEDIA_LIBRARY, icon: FolderOpen },
    ],
  },
  {
    title: 'Website',
    roles: SUPER,
    items: [
      { label: 'Hero Slides', href: ROUTES.CMS_HERO_SLIDES, icon: GalleryHorizontal },
      { label: 'About Page', href: ROUTES.CMS_ABOUT, icon: Info },
      { label: 'Why Choose Us', href: ROUTES.CMS_WHY_CHOOSE_US, icon: ThumbsUp },
      { label: 'Homepage Sections', href: ROUTES.CMS_HOMEPAGE_SECTIONS, icon: LayoutGrid },
      { label: 'Footer Links', href: ROUTES.CMS_FOOTER_LINKS, icon: Link2 },
      { label: 'Website Settings', href: ROUTES.CMS_WEBSITE_SETTINGS, icon: Globe },
      { label: 'SEO', href: ROUTES.CMS_SEO, icon: Search },
    ],
  },
  {
    title: 'Account',
    items: [{ label: 'Profile', href: ROUTES.PROFILE, icon: User }],
  },
]

const BREADCRUMBS = {
  [ROUTES.DASHBOARD]: [{ label: 'Dashboard' }],
  [ROUTES.PROFILE]: [{ label: 'Profile' }],
  [ROUTES.CHANGE_PASSWORD]: [
    { label: 'Profile', href: ROUTES.PROFILE },
    { label: 'Change password' },
  ],
  [ROUTES.BRANCHES]: [{ label: 'Branches' }],
  [ROUTES.BRANCH_ADMINS]: [
    { label: 'Branches', href: ROUTES.BRANCHES },
    { label: 'Branch Admins' },
  ],
  [ROUTES.SERVICES]: [{ label: 'Catalogue' }, { label: 'Services' }],
  [ROUTES.DEALS]: [{ label: 'Catalogue' }, { label: 'Deals & Packages' }],
  [ROUTES.CATEGORIES]: [{ label: 'Catalogue' }, { label: 'Categories' }],
  [ROUTES.STAFF]: [{ label: 'Staff' }],
  [ROUTES.PRODUCTS]: [{ label: 'Products' }],
  [ROUTES.CUSTOMERS]: [{ label: 'Customers' }],
  [ROUTES.APPOINTMENTS]: [{ label: 'Appointments' }],
  [ROUTES.GALLERY]: [{ label: 'Gallery' }],
  [ROUTES.BLOG]: [{ label: 'Blog' }],
  [ROUTES.FAQS]: [{ label: 'FAQs' }],
  [ROUTES.MEDIA_LIBRARY]: [{ label: 'Media Library' }],
  [ROUTES.PROMOTIONS]: [{ label: 'Promotions' }],
  [ROUTES.COUPONS]: [{ label: 'Coupons' }],
  [ROUTES.TESTIMONIALS]: [{ label: 'Testimonials' }],
  [ROUTES.REVIEWS]: [{ label: 'Reviews' }],
  [ROUTES.FINANCE]: [{ label: 'Finance' }],
  [ROUTES.INVOICES]: [{ label: 'Invoices' }],
  [ROUTES.EXPENSES]: [{ label: 'Expenses' }],
  [ROUTES.REPORTS]: [{ label: 'Reports' }],
  [ROUTES.CMS_HERO_SLIDES]: [{ label: 'Website CMS' }, { label: 'Hero Slides' }],
  [ROUTES.CMS_ABOUT]: [{ label: 'Website CMS' }, { label: 'About Page' }],
  [ROUTES.CMS_WHY_CHOOSE_US]: [{ label: 'Website CMS' }, { label: 'Why Choose Us' }],
  [ROUTES.CMS_HOMEPAGE_SECTIONS]: [{ label: 'Website CMS' }, { label: 'Homepage Sections' }],
  [ROUTES.CMS_FOOTER_LINKS]: [{ label: 'Website CMS' }, { label: 'Footer Links' }],
  [ROUTES.CMS_WEBSITE_SETTINGS]: [{ label: 'Website CMS' }, { label: 'Website Settings' }],
  [ROUTES.CMS_SEO]: [{ label: 'Website CMS' }, { label: 'SEO' }],
  [ROUTES.KIOSK]: [{ label: 'POS Sales' }],
  [ROUTES.POS_LOGINS]: [{ label: 'POS Logins' }],
  [ROUTES.MY_BRANCH]: [{ label: 'Branch Details' }],
  [ROUTES.BRANCH_MENU]: [{ label: 'Branch Menu' }],
}

export function AdminLayout() {
  const { pathname } = useLocation()
  const { role, isSuperAdmin } = useRole()
  const { selectedBranch } = useBranchFocus()
  const ctx = { branch: isSuperAdmin ? selectedBranch : null }
  const allowed = (entry) =>
    (!entry.roles || entry.roles.includes(role)) && (!entry.when || entry.when(ctx))
  const sections = NAV_SECTIONS.filter(allowed)
    .map((section) => ({
      ...section,
      title: typeof section.title === 'function' ? section.title(ctx) : section.title,
      items: section.items.filter(allowed),
    }))
    .filter((section) => section.items.length > 0)

  return (
    <div className="flex h-screen bg-clinic-canvas">
      <Sidebar sections={sections} />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Topbar breadcrumbItems={BREADCRUMBS[pathname] ?? []} />
        <main className="flex-1 overflow-y-auto px-4 pt-1 pb-6 sm:px-6">
          <Outlet />
        </main>
        <Footer />
      </div>
    </div>
  )
}
