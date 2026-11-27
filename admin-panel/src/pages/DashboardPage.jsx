import { Alert } from '@/components/ui/Alert'
import { StatsGrid } from '@/components/dashboard/StatsGrid'
import { RevenueChart } from '@/components/dashboard/RevenueChart'
import { BookingsStatusChart } from '@/components/dashboard/BookingsStatusChart'
import { PaymentMethodsCard } from '@/components/dashboard/PaymentMethodsCard'
import { RecentBookings } from '@/components/dashboard/RecentBookings'
import { RecentCustomers } from '@/components/dashboard/RecentCustomers'
import { RecentActivities } from '@/components/dashboard/RecentActivities'
import { BookingsCalendar } from '@/components/dashboard/BookingsCalendar'
import { QuickActions } from '@/components/dashboard/QuickActions'
import {
  useDashboardStats,
  useRevenueChart,
  usePaymentMethodBreakdown,
  useRecentCustomers,
  useRecentBookings,
  useRecentActivities,
} from '@/hooks/useDashboard'
import { useAuth } from '@/hooks/useAuth'
import { useBranchFocus } from '@/hooks/useBranches'
import { BranchOverview } from '@/components/branches/BranchOverview'
import { useRole } from '@/hooks/useRole'
import { PosDashboardPage } from '@/pages/PosDashboardPage'
import { CalendarDays } from 'lucide-react'
import bannerArt from '@/assets/clinic/banner.webp'
import symbolCrimson from '@/assets/studio/studio-logo-symbol-crimson.svg'

/** The studio's greeting, in the clinic dashboard's banner. */
function WelcomeBanner({ name }) {
  const today = new Date().toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
  return (
    <section className="relative flex min-h-48 items-center overflow-hidden rounded-2xl bg-linear-to-r from-[#ebcfc9] via-[#f5e6dc] to-[#ebcfc9] px-6 py-8 sm:px-8">
      <img
        src={symbolCrimson}
        alt=""
        width="400"
        height="265"
        className="absolute top-1/2 left-6 hidden h-36 w-auto -translate-y-1/2 opacity-10 xl:block"
      />
      <img
        src={bannerArt}
        alt=""
        className="absolute inset-y-0 right-0 hidden h-full w-auto [mask-image:linear-gradient(to_right,transparent,#000_28%)] object-cover md:block"
      />
      <div className="relative max-w-lg xl:ml-60">
        <h1 className="font-display text-primary text-2xl font-semibold tracking-[0.03em]">
          Welcome back{name ? `, ${name}` : ''}!
        </h1>
        <p className="mt-2 text-sm text-gray-800">
          Appointments, received payments and staff across all branches of Jasmine Aesthetic Studio.
        </p>
        <p className="bg-primary mt-4 inline-flex items-center gap-2.5 rounded-xl px-4 py-2 text-sm text-white">
          <CalendarDays size={16} /> {today}
        </p>
      </div>
    </section>
  )
}

/** The owner always sees all branches; a branch admin sees their own POS. */
export function DashboardPage() {
  const { isBranchAdmin } = useRole()
  return isBranchAdmin ? <PosDashboardPage /> : <SalonDashboard />
}

function SalonDashboard() {
  const { user } = useAuth()
  const { hasMultipleBranches } = useBranchFocus()
  const stats = useDashboardStats()
  const revenue = useRevenueChart(12)
  const paymentMethods = usePaymentMethodBreakdown()
  const customers = useRecentCustomers(5)
  const bookings = useRecentBookings(5)
  const activities = useRecentActivities(8)

  // Each panel handles its own loading/empty state, so only a hard failure of
  // the headline query is worth interrupting the whole page for.
  const failed = stats.isError

  return (
    <div className="space-y-6">
      <WelcomeBanner name={user?.name} />

      {failed && (
        <Alert variant="danger" title="Couldn't load dashboard data">
          {stats.error?.response?.data?.message ?? 'Please check your connection and try again.'}
        </Alert>
      )}

      <StatsGrid stats={stats.data} isLoading={stats.isLoading} />

      {hasMultipleBranches && <BranchOverview />}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <RevenueChart data={revenue.data} isLoading={revenue.isLoading} />
        </div>
        <BookingsStatusChart stats={stats.data} isLoading={stats.isLoading} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <PaymentMethodsCard breakdown={paymentMethods.data} isLoading={paymentMethods.isLoading} />
        <div className="lg:col-span-2">
          <RecentActivities activities={activities.data} isLoading={activities.isLoading} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <RecentBookings bookings={bookings.data} isLoading={bookings.isLoading} />
        </div>
        <QuickActions />
      </div>

      <RecentCustomers customers={customers.data} isLoading={customers.isLoading} />

      <BookingsCalendar />
    </div>
  )
}
