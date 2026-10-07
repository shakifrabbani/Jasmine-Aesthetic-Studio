import { DollarSign, CalendarDays, CalendarRange, Wallet, Receipt, TrendingUp, AlertCircle } from 'lucide-react'
import { StatCard } from '@/components/dashboard/StatCard'
import { LineChartCard } from '@/components/ui/charts/LineChartCard'
import { BarChartCard } from '@/components/ui/charts/BarChartCard'
import {
  useFinanceStats,
  useFinanceRevenueChart,
  useFinanceExpenseChart,
  useFinanceProfitChart,
  useFinanceAppointmentChart,
  useFinancePopularServices,
  useFinanceStaffPerformance,
} from '@/hooks/useFinanceDashboard'
import { formatCurrency } from '@/utils/format'

export function FinanceDashboardPage() {
  const stats = useFinanceStats()
  const revenueChart = useFinanceRevenueChart(12)
  const expenseChart = useFinanceExpenseChart(12)
  const profitChart = useFinanceProfitChart(12)
  const appointmentChart = useFinanceAppointmentChart(12)
  const popularServices = useFinancePopularServices(8)
  const staffPerformance = useFinanceStaffPerformance(8)

  const cards = [
    { label: "Today's Revenue", value: formatCurrency(stats.data?.today_revenue), icon: DollarSign, tone: 'primary' },
    { label: 'This Week', value: formatCurrency(stats.data?.week_revenue), icon: CalendarDays, tone: 'blue' },
    { label: 'This Month', value: formatCurrency(stats.data?.month_revenue), icon: CalendarRange, tone: 'blue' },
    { label: 'Total Revenue', value: formatCurrency(stats.data?.total_revenue), icon: TrendingUp, tone: 'primary' },
    { label: 'Expenses', value: formatCurrency(stats.data?.total_expenses), icon: Receipt, tone: 'red' },
    { label: 'Profit', value: formatCurrency(stats.data?.profit), icon: Wallet, tone: 'green' },
    { label: 'Outstanding Payments', value: formatCurrency(stats.data?.outstanding_payments), icon: AlertCircle, tone: 'amber' },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Finance Dashboard</h1>
        <p className="mt-1 text-sm text-gray-500">Revenue, expenses, and profit at a glance</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card, i) => (
          <StatCard key={card.label} {...card} isLoading={stats.isLoading} index={i} />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <LineChartCard title="Revenue" data={revenueChart.data ?? []} xKey="label" lines={[{ key: 'revenue', label: 'Revenue', color: '#e6007e' }]} />
        <BarChartCard title="Expenses" data={expenseChart.data ?? []} xKey="label" bars={[{ key: 'expenses', label: 'Expenses', color: '#ef4444' }]} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <LineChartCard title="Profit" data={profitChart.data ?? []} xKey="label" lines={[{ key: 'profit', label: 'Profit', color: '#22c55e' }]} />
        <BarChartCard title="Appointments" data={appointmentChart.data ?? []} xKey="label" bars={[{ key: 'appointments', label: 'Appointments', color: '#3b82f6' }]} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <BarChartCard title="Popular Services (Revenue)" data={popularServices.data ?? []} xKey="label" bars={[{ key: 'revenue', label: 'Revenue', color: '#e6007e' }]} />
        <BarChartCard title="Staff Performance (Revenue)" data={staffPerformance.data ?? []} xKey="label" bars={[{ key: 'revenue', label: 'Revenue', color: '#8b5cf6' }]} />
      </div>
    </div>
  )
}
