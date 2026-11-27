import { dashboardHref } from '@/utils/dashboardLinks'
import { DashboardLink } from '@/components/dashboard/DashboardLink'
import { ROUTES } from '@/constants/routes'
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend } from 'recharts'
import { Card } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/ui/EmptyState'
import { Wallet } from 'lucide-react'
import { CHART_TOOLTIP_STYLE } from '@/components/ui/charts/palette'
import { formatCurrency } from '@/utils/format'

// Fixed per-method colors, in hues that sit with the brand, so "Cash" always reads the
// same regardless of how many methods currently have a nonzero amount.
const COLORS = { Cash: '#6b8f71', Card: '#7e0f1b', 'Bank Transfer': '#5b6b7a', 'Online Payment': '#d2ac67', Online: '#d2ac67' }

/**
 * How much of everything collected (kiosk checkouts + any payment recorded
 * against a website-originated booking's invoice) came in through each
 * method — backed by GET /dashboard/payment-methods, a straight group-by
 * over completed Payments.
 */
export function PaymentMethodsCard({ breakdown, isLoading }) {
  const data = (breakdown ?? [])
    .map((row) => ({ name: row.label, value: row.amount }))
    .filter((d) => d.value > 0)
  const total = (breakdown ?? []).reduce((sum, row) => sum + row.amount, 0)

  return (
    <Card className="h-full">
      <Card.Header>
        <Card.Title><DashboardLink allBranches to={dashboardHref(ROUTES.FINANCE, { tab: 'payments', status: 'completed' })} className="hover:text-primary-text hover:underline focus-visible:underline">Payment Methods</DashboardLink></Card.Title>
      </Card.Header>
      <Card.Body>
        {isLoading ? (
          <Skeleton className="h-[280px] w-full" />
        ) : data.length === 0 ? (
          <EmptyState icon={Wallet} title="No payments collected yet" />
        ) : (
          <>
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie data={data} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="82%" paddingAngle={2}>
                  {data.map((entry) => (
                    <Cell key={entry.name} fill={COLORS[entry.name]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={CHART_TOOLTIP_STYLE} formatter={(value) => formatCurrency(value)} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
            <p className="mt-2 text-center text-sm text-gray-500">
              Total collected <span className="font-semibold text-gray-900">{formatCurrency(total)}</span>
            </p>
          </>
        )}
      </Card.Body>
    </Card>
  )
}
