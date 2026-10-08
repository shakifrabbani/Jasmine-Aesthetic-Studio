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

/**
 * Home screen. The salon-wide dashboard below is the Super Admin's; a Branch
 * Admin lands on their branch's POS dashboard instead (and the API refuses
 * them the /dashboard endpoints, so this isn't just hidden).
 */
export function DashboardPage() {
  const { isBranchAdmin } = useRole()

  return isBranchAdmin ? <PosDashboardPage /> : <SalonDashboard />
}

function SalonDashboard() {
  const { user } = useAuth()
  const { isAllBranches, selectedBranch, hasMultipleBranches } = useBranchFocus()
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
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">
          Welcome back{user?.name ? `, ${user.name.split(' ')[0]}` : ''}
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          {isAllBranches
            ? `Here's what's happening across ${hasMultipleBranches ? 'all your branches' : 'your salon'} today.`
            : `Here's what's happening at ${selectedBranch.name} today.`}
        </p>
      </div>

      {failed && (
        <Alert variant="danger" title="Couldn't load dashboard data">
          {stats.error?.response?.data?.message ?? 'Please check your connection and try again.'}
        </Alert>
      )}

      <StatsGrid stats={stats.data} isLoading={stats.isLoading} />

      {isAllBranches && hasMultipleBranches && <BranchOverview />}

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
