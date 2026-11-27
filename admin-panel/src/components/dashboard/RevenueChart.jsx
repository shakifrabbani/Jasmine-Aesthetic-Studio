import { dashboardHref } from '@/utils/dashboardLinks'
import { DashboardLink } from '@/components/dashboard/DashboardLink'
import { ROUTES } from '@/constants/routes'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts'
import { Card } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/ui/EmptyState'
import { TrendingUp } from 'lucide-react'
import { formatCurrency } from '@/utils/format'

export function RevenueChart({ data, isLoading }) {
  const hasData = Array.isArray(data) && data.some((d) => d.revenue > 0)

  return (
    <Card className="h-full">
      <Card.Header>
        <Card.Title><DashboardLink allBranches to={dashboardHref(ROUTES.FINANCE, { tab: 'payments', status: 'completed' })} className="hover:text-primary-text hover:underline focus-visible:underline">Monthly Payments Received</DashboardLink></Card.Title>
        <span className="text-xs text-gray-400">Last 12 months</span>
      </Card.Header>
      <Card.Body>
        {isLoading ? (
          <Skeleton className="h-[280px] w-full" />
        ) : !hasData ? (
          <EmptyState
            icon={TrendingUp}
            title="No revenue yet"
            description="Received payments from every branch appear here."
          />
        ) : (
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={data} margin={{ top: 4, right: 8, left: -8, bottom: 0 }}>
              <defs>
                <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#7e0f1b" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#7e0f1b" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e8e4e0" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 12, fill: '#797068' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 12, fill: '#797068' }}
                axisLine={false}
                tickLine={false}
                width={92}
                tickFormatter={(v) => formatCurrency(v)}
              />
              <Tooltip
                contentStyle={{ borderRadius: 8, fontSize: 12, border: '1px solid #e8e4e0' }}
                formatter={(value, name) =>
                  name === 'revenue' ? [formatCurrency(value), 'Payments received'] : [value, 'Bookings']
                }
              />
              <Area
                type="monotone"
                dataKey="revenue"
                stroke="#7e0f1b"
                strokeWidth={2}
                fill="url(#revenueFill)"
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </Card.Body>
    </Card>
  )
}
