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

export function AppRouter() {
  return (
    <Routes>
      <Route element={<GuestRoute />}>
        <Route path={ROUTES.LOGIN} element={<LoginPage />} />
        <Route path={ROUTES.FORGOT_PASSWORD} element={<ForgotPasswordPage />} />
        <Route path={ROUTES.RESET_PASSWORD} element={<ResetPasswordPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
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

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
