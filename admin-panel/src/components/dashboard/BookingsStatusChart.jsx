import { DashboardLink } from '@/components/dashboard/DashboardLink'
import { ROUTES } from '@/constants/routes'
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend } from 'recharts'
import { Card } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/ui/EmptyState'
import { CalendarDays } from 'lucide-react'
import { CHART_TOOLTIP_STYLE } from '@/components/ui/charts/palette'

// Deliberately NOT brand-tinted: amber/green/red carry meaning here (pending /
// completed / cancelled). Recoloring them brown would make the chart on-brand
// and unreadable at the same time.
const COLORS = { Pending: '#f59e0b', Completed: '#10b981', Cancelled: '#ef4444' }

export function BookingsStatusChart({ stats, isLoading }) {
  const data = [
    { name: 'Pending', value: stats?.pending ?? 0 },
    { name: 'Completed', value: stats?.completed ?? 0 },
    { name: 'Cancelled', value: stats?.cancelled ?? 0 },
  ].filter((d) => d.value > 0)

  return (
    <Card className="h-full">
      <Card.Header>
        <Card.Title><DashboardLink allBranches to={ROUTES.APPOINTMENTS} className="hover:text-primary-text hover:underline focus-visible:underline">Bookings by Status</DashboardLink></Card.Title>
      </Card.Header>
      <Card.Body>
        {isLoading ? (
          <Skeleton className="h-[280px] w-full" />
        ) : data.length === 0 ? (
          <EmptyState icon={CalendarDays} title="No bookings yet" />
        ) : (
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie data={data} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="82%" paddingAngle={2}>
                {data.map((entry) => (
                  <Cell key={entry.name} fill={COLORS[entry.name]} />
                ))}
              </Pie>
              <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
        )}
      </Card.Body>
    </Card>
  )
}
