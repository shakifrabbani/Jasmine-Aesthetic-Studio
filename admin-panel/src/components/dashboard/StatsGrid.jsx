import { ROUTES } from '@/constants/routes'
import { dashboardDates, dashboardHref } from '@/utils/dashboardLinks'
import {
  DollarSign,
  TrendingUp,
  CalendarRange,
  CalendarClock,
  Wallet,
  Receipt,
  Users,
  UserCog,
  Scissors,
  CalendarDays,
  Clock,
  CheckCircle2,
  XCircle,
} from 'lucide-react'
import { StatCard } from '@/components/dashboard/StatCard'
import { formatCurrency, formatNumber } from '@/utils/format'

export function StatsGrid({ stats, isLoading }) {
  const payments = (period) => dashboardHref(ROUTES.FINANCE, { tab: 'payments', status: 'completed', ...dashboardDates(period) })
  const cards = [
    { to: payments(), label: 'Payments Received', value: formatCurrency(stats?.total_revenue), icon: DollarSign, tone: 'primary', hint: 'Received payments, excluding refunds' },
    { to: payments('today'), label: "Today's Payments", value: formatCurrency(stats?.today_revenue), icon: TrendingUp, tone: 'green' },
    { to: payments('month'), label: "This Month's Payments", value: formatCurrency(stats?.month_revenue), icon: CalendarClock, tone: 'rose' },
    { to: payments('year'), label: "This Year's Payments", value: formatCurrency(stats?.year_revenue), icon: CalendarRange, tone: 'rose' },
    { to: ROUTES.EXPENSES, label: 'Expenses', value: formatCurrency(stats?.total_expenses), icon: Receipt, tone: 'red' },
    { to: ROUTES.FINANCE, label: 'Net Collections', value: formatCurrency(stats?.profit), icon: Wallet, tone: stats && stats.profit < 0 ? 'red' : 'green', hint: 'Received payments minus expenses' },
    { to: ROUTES.CUSTOMERS, label: 'Customers', value: formatNumber(stats?.customers), icon: Users, tone: 'rose' },
    { to: ROUTES.STAFF, label: 'Staff', value: formatNumber(stats?.staff), icon: UserCog, tone: 'gray', hint: 'All staff' },
    { to: ROUTES.SERVICES, label: 'Services', value: formatNumber(stats?.services), icon: Scissors, tone: 'gray', hint: 'Active' },
    { to: ROUTES.APPOINTMENTS, label: 'Bookings', value: formatNumber(stats?.bookings), icon: CalendarDays, tone: 'primary', hint: 'All time' },
    { to: dashboardHref(ROUTES.APPOINTMENTS, { status: 'pending_group' }), label: 'Pending', value: formatNumber(stats?.pending), icon: Clock, tone: 'amber' },
    { to: dashboardHref(ROUTES.APPOINTMENTS, { status: 'completed' }), label: 'Completed', value: formatNumber(stats?.completed), icon: CheckCircle2, tone: 'green' },
    { to: dashboardHref(ROUTES.APPOINTMENTS, { status: 'cancelled_group' }), label: 'Cancelled', value: formatNumber(stats?.cancelled), icon: XCircle, tone: 'red' },
  ]

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {cards.map((card, i) => (
        <StatCard allBranches key={card.label} {...card} isLoading={isLoading} index={i} />
      ))}
    </div>
  )
}
