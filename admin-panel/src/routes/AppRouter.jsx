import { Routes, Route } from 'react-router-dom'
import { AdminLayout } from '@/components/layout/AdminLayout'
import { ProtectedRoute } from '@/routes/ProtectedRoute'
import { RoleRoute } from '@/routes/RoleRoute'
import { ROLES } from '@/constants/roles'
import { PosLoginsPage } from '@/pages/pos-logins/PosLoginsPage'
import { MyBranchPage } from '@/pages/my-branch/MyBranchPage'
import { BranchMenuPage } from '@/pages/branch-menu/BranchMenuPage'
import { GuestRoute } from '@/routes/GuestRoute'
import { DashboardPage } from '@/pages/DashboardPage'
import { LoginPage } from '@/pages/auth/LoginPage'
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage'
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage'
import { ProfilePage } from '@/pages/profile/ProfilePage'
import { ChangePasswordPage } from '@/pages/profile/ChangePasswordPage'
import { ServicesListPage } from '@/pages/services/ServicesListPage'
import { DealsListPage } from '@/pages/deals/DealsListPage'
import { CategoriesListPage } from '@/pages/categories/CategoriesListPage'
import { StaffListPage } from '@/pages/staff/StaffListPage'
import { ProductsListPage } from '@/pages/products/ProductsListPage'
import { CustomersListPage } from '@/pages/customers/CustomersListPage'
import { CustomerProfilePage } from '@/pages/customers/CustomerProfilePage'
import { AppointmentsListPage } from '@/pages/appointments/AppointmentsListPage'
import { GalleryListPage } from '@/pages/gallery/GalleryListPage'
import { TestimonialsListPage } from '@/pages/testimonials/TestimonialsListPage'
import { ReviewsListPage } from '@/pages/reviews/ReviewsListPage'
import { PromotionsPage } from '@/pages/promotions/PromotionsPage'
import { CouponsListPage } from '@/pages/coupons/CouponsListPage'
import { BlogPage } from '@/pages/blog/BlogPage'
import { FaqListPage } from '@/pages/faq/FaqListPage'
import { MediaLibraryPage } from '@/pages/media/MediaLibraryPage'
import { InvoicesListPage } from '@/pages/invoices/InvoicesListPage'
import { ExpensesListPage } from '@/pages/expenses/ExpensesListPage'
import { FinancePage } from '@/pages/finance/FinancePage'
import { ReportsPage } from '@/pages/reports/ReportsPage'
import { HeroSlidesListPage } from '@/pages/website-cms/HeroSlidesListPage'
import { AboutPage } from '@/pages/website-cms/AboutPage'
import { WhyChooseUsPage } from '@/pages/website-cms/WhyChooseUsPage'
import { HomepageSectionsPage } from '@/pages/website-cms/HomepageSectionsPage'
import { FooterLinksPage } from '@/pages/website-cms/FooterLinksPage'
import { WebsiteSettingsPage } from '@/pages/website-cms/WebsiteSettingsPage'
import { SeoSettingsPage } from '@/pages/website-cms/SeoSettingsPage'
import { KioskPage } from '@/pages/kiosk/KioskPage'
import { BranchesListPage } from '@/pages/branches/BranchesListPage'
import { BranchAdminsListPage } from '@/pages/branch-admins/BranchAdminsListPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { ROUTES } from '@/constants/routes'
import { CLINIC_HOME, CLINIC_RESOURCES } from '@/constants/clinic'
import { ClinicLayout, ClinicModule } from '@/components/clinic/ClinicLayout'
import { ClinicDashboardPage } from '@/pages/clinic/ClinicDashboardPage'
import { ClinicResourcePage } from '@/pages/clinic/ClinicResourcePage'
import { ClinicPatientPage } from '@/pages/clinic/ClinicPatientPage'
import { ClinicGalleryPage } from '@/pages/clinic/ClinicGalleryPage'
import { ClinicCertificatesPage } from '@/pages/clinic/ClinicCertificatesPage'
import { ClinicWebsiteGalleryPage } from '@/pages/clinic/ClinicWebsiteGalleryPage'
import { ClinicBillingPage } from '@/pages/clinic/ClinicBillingPage'
import { ClinicInvoicesPage } from '@/pages/clinic/ClinicInvoicesPage'
import { ClinicPurchasesPage } from '@/pages/clinic/ClinicPurchasesPage'
import { PharmacyReportsPage } from '@/pages/clinic/PharmacyReportsPage'
import { ClinicAuditPage, ClinicNotificationsPage, ClinicReportsPage, ClinicSettingsPage, ClinicUsersPage } from '@/pages/clinic/ClinicAdminPages'

// The clinic pages drawn by ClinicResourcePage straight from their config.
const CLINIC_LISTS = [
  'youtube-shorts',
  'categories',
  'suppliers',
  'patients',
  'appointments',
  'consultations',
  'assessments',
  'sessions',
  'follow-ups',
  'treatments',
  'packages',
  'patient-packages',
  'products',
  'pharmacy',
  'inventory',
  'staff',
  'expenses',
  'payments',
]
const clinicPage = (module, element, ability) => <ClinicModule module={module} ability={ability}>{element}</ClinicModule>

export function AppRouter() {
  return (
    <Routes>
      <Route element={<GuestRoute />}>
        <Route path={ROUTES.LOGIN} element={<LoginPage />} />
        <Route path={ROUTES.FORGOT_PASSWORD} element={<ForgotPasswordPage />} />
        <Route path={ROUTES.RESET_PASSWORD} element={<ResetPasswordPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        {/* Skin clinic: its own layout, its own records. */}
        <Route element={<RoleRoute allow={[ROLES.SUPER_ADMIN, ROLES.CLINIC_STAFF]} />}>
          <Route path={CLINIC_HOME} element={<ClinicLayout />}>
            <Route index element={clinicPage('dashboard', <ClinicDashboardPage />)} />
            {CLINIC_LISTS.map((name) => (
              <Route key={name} path={name} element={clinicPage(CLINIC_RESOURCES[name].module, <ClinicResourcePage name={name} />)} />
            ))}
            <Route path="patients/:uuid" element={clinicPage('patients', <ClinicPatientPage />)} />
            <Route path="gallery" element={clinicPage('photos', <ClinicGalleryPage />)} />
            <Route path="certificates" element={clinicPage('staff', <ClinicCertificatesPage />)} />
            <Route path="website-gallery" element={clinicPage('website', <ClinicWebsiteGalleryPage />)} />
            <Route path="billing" element={clinicPage('billing', <ClinicBillingPage />, 'manage')} />
            <Route path="invoices" element={clinicPage('billing', <ClinicInvoicesPage />)} />
            <Route path="purchases" element={clinicPage('products', <ClinicPurchasesPage />)} />
            <Route path="pharmacy-reports" element={clinicPage('products', <PharmacyReportsPage />)} />
            <Route path="reports" element={clinicPage('reports', <ClinicReportsPage />)} />
            <Route path="notifications" element={clinicPage('notifications', <ClinicNotificationsPage />)} />
            <Route path="users" element={clinicPage('users', <ClinicUsersPage />)} />
            <Route path="settings" element={clinicPage('settings', <ClinicSettingsPage />)} />
            <Route path="audit" element={clinicPage('audit', <ClinicAuditPage />)} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="profile/change-password" element={<ChangePasswordPage />} />
          </Route>
        </Route>

        {/* Everything below is the Aesthetic Studio's. */}
        <Route element={<RoleRoute allow={[ROLES.SUPER_ADMIN, ROLES.BRANCH_ADMIN]} />}>
        <Route element={<AdminLayout />}>
          {/* Super Admin and Branch Admin — branch-scoped by the API. */}
          <Route path={ROUTES.DASHBOARD} element={<DashboardPage />} />
          <Route path={ROUTES.PROFILE} element={<ProfilePage />} />
          <Route path={ROUTES.CHANGE_PASSWORD} element={<ChangePasswordPage />} />
          <Route path={ROUTES.STAFF} element={<StaffListPage />} />
          {/* Products sold at a branch's till: the Super Admin's for any branch, a Branch Admin's for their own. */}
          <Route path={ROUTES.PRODUCTS} element={<ProductsListPage />} />
          <Route path={ROUTES.CUSTOMERS} element={<CustomersListPage />} />
          <Route path={ROUTES.CUSTOMER_PROFILE} element={<CustomerProfilePage />} />
          <Route path={ROUTES.APPOINTMENTS} element={<AppointmentsListPage />} />
          <Route path={ROUTES.INVOICES} element={<InvoicesListPage />} />
          <Route path={ROUTES.EXPENSES} element={<ExpensesListPage />} />
          <Route path={ROUTES.FINANCE} element={<FinancePage />} />
          <Route path={ROUTES.REPORTS} element={<ReportsPage />} />
          <Route path={ROUTES.KIOSK} element={<KioskPage />} />
          <Route path={ROUTES.POS_LOGINS} element={<PosLoginsPage />} />
          <Route path={ROUTES.BRANCH_MENU} element={<BranchMenuPage />} />
          {/* Coupons — the only discount on a bill: the salon's, and a branch's own. */}
          <Route path={ROUTES.COUPONS} element={<CouponsListPage />} />
          {/* A Branch Admin's own branch; the Super Admin's currently open one. */}
          <Route path={ROUTES.MY_BRANCH} element={<MyBranchPage />} />

          {/* The owner's: branches, admin accounts, catalogue, marketing, website. */}
          <Route element={<RoleRoute allow={[ROLES.SUPER_ADMIN]} />}>
            <Route path={ROUTES.BRANCHES} element={<BranchesListPage />} />
            <Route path={ROUTES.BRANCH_ADMINS} element={<BranchAdminsListPage />} />
            <Route path={ROUTES.SERVICES} element={<ServicesListPage />} />
            <Route path={ROUTES.DEALS} element={<DealsListPage />} />
            <Route path={ROUTES.CATEGORIES} element={<CategoriesListPage />} />
            <Route path={ROUTES.GALLERY} element={<GalleryListPage />} />
            <Route path={ROUTES.BLOG} element={<BlogPage />} />
            <Route path={ROUTES.FAQS} element={<FaqListPage />} />
            <Route path={ROUTES.MEDIA_LIBRARY} element={<MediaLibraryPage />} />
            <Route path={ROUTES.TESTIMONIALS} element={<TestimonialsListPage />} />
            <Route path={ROUTES.REVIEWS} element={<ReviewsListPage />} />
            <Route path={ROUTES.PROMOTIONS} element={<PromotionsPage />} />
            <Route path={ROUTES.CMS_HERO_SLIDES} element={<HeroSlidesListPage />} />
            <Route path={ROUTES.CMS_ABOUT} element={<AboutPage />} />
            <Route path={ROUTES.CMS_WHY_CHOOSE_US} element={<WhyChooseUsPage />} />
            <Route path={ROUTES.CMS_HOMEPAGE_SECTIONS} element={<HomepageSectionsPage />} />
            <Route path={ROUTES.CMS_FOOTER_LINKS} element={<FooterLinksPage />} />
            <Route path={ROUTES.CMS_WEBSITE_SETTINGS} element={<WebsiteSettingsPage />} />
            <Route path={ROUTES.CMS_SEO} element={<SeoSettingsPage />} />
          </Route>
        </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
