import { useSearchParams } from 'react-router-dom'
import { Store } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Tabs } from '@/components/ui/Tabs'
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
import { useBranchFocus, useOpenBranch } from '@/hooks/useBranches'
import { BranchOverview } from '@/components/branches/BranchOverview'
import { useRole } from '@/hooks/useRole'
import { PosDashboardPage } from '@/pages/PosDashboardPage'

/**
 * Home screen.
 * - Branch Admin: their branch's POS dashboard (the API refuses them the
 *   salon-wide /dashboard endpoints, so this isn't just hidden).
 * - Super Admin with a branch open (Branches → Open, or the topbar
 *   switcher): that branch exactly as its admin sees it, plus the branch's
 *   overview on a second tab.
 * - Super Admin on "All branches": the salon-wide dashboard.
 */
export function DashboardPage() {
  const { isBranchAdmin } = useRole()
  const { selectedBranch } = useBranchFocus()

  if (isBranchAdmin) return <PosDashboardPage />
  if (selectedBranch) return <BranchDashboard branch={selectedBranch} />
  return <SalonDashboard />
}

const BRANCH_VIEWS = [
  { value: 'pos', label: 'POS Dashboard' },
  { value: 'overview', label: 'Branch Overview' },
]

function BranchDashboard({ branch }) {
  const openBranch = useOpenBranch()
  const [params, setParams] = useSearchParams()
  const view = params.get('view') === 'overview' ? 'overview' : 'pos'

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="bg-primary-tint text-primary-text inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold">
            <Store size={13} /> Branch view · as Super Admin
          </p>
          <h1 className="mt-2 text-2xl font-semibold text-gray-900">{branch.name}</h1>
          <p className="mt-1 text-sm text-gray-500">
            {view === 'pos'
              ? 'Exactly what this branch’s admin sees on their home screen — updates every 30 seconds.'
              : 'Bookings, revenue, customers and activity for this branch.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Tabs
            tabs={BRANCH_VIEWS}
            active={view}
            onChange={(next) => setParams(next === 'pos' ? {} : { view: next }, { replace: true })}
          />
          <Button
            variant="outline"
            size="sm"
            onClick={() => openBranch(null, { goToDashboard: false })}
          >
            All branches
          </Button>
        </div>
      </div>

      {view === 'pos' ? <PosDashboardPage embedded /> : <SalonDashboard embedded />}
    </div>
  )
}

function SalonDashboard({ embedded = false }) {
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
      <div className={embedded ? 'hidden' : undefined}>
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
