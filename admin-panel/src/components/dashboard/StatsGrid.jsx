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
  const cards = [
    { label: 'Total Revenue', value: formatCurrency(stats?.total_revenue), icon: DollarSign, tone: 'primary', hint: 'Completed bookings' },
    { label: "Today's Revenue", value: formatCurrency(stats?.today_revenue), icon: TrendingUp, tone: 'green' },
    { label: "This Month's Revenue", value: formatCurrency(stats?.month_revenue), icon: CalendarClock, tone: 'blue' },
    { label: "This Year's Revenue", value: formatCurrency(stats?.year_revenue), icon: CalendarRange, tone: 'blue' },
    { label: 'Expenses', value: formatCurrency(stats?.total_expenses), icon: Receipt, tone: 'red' },
    { label: 'Profit', value: formatCurrency(stats?.profit), icon: Wallet, tone: stats && stats.profit < 0 ? 'red' : 'green', hint: 'Revenue minus expenses' },
    { label: 'Customers', value: formatNumber(stats?.customers), icon: Users, tone: 'blue' },
    { label: 'Staff', value: formatNumber(stats?.staff), icon: UserCog, tone: 'gray', hint: 'Active' },
    { label: 'Services', value: formatNumber(stats?.services), icon: Scissors, tone: 'gray', hint: 'Active' },
    { label: 'Bookings', value: formatNumber(stats?.bookings), icon: CalendarDays, tone: 'primary', hint: 'All time' },
    { label: 'Pending', value: formatNumber(stats?.pending), icon: Clock, tone: 'amber' },
    { label: 'Completed', value: formatNumber(stats?.completed), icon: CheckCircle2, tone: 'green' },
    { label: 'Cancelled', value: formatNumber(stats?.cancelled), icon: XCircle, tone: 'red' },
  ]

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {cards.map((card, i) => (
        <StatCard key={card.label} {...card} isLoading={isLoading} index={i} />
      ))}
    </div>
  )
}
