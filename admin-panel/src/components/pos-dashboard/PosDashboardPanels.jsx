import { ROUTES } from '@/constants/routes'
import { dashboardDates, dashboardHref } from '@/utils/dashboardLinks'
import { Link } from 'react-router-dom'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts'
import { ArrowRight, Receipt, TrendingUp, Wallet } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Skeleton } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/ui/EmptyState'
import { CHART_AXIS_TEXT, CHART_GRID, CHART_TOOLTIP_STYLE } from '@/components/ui/charts/palette'
import { formatCurrency, formatCurrencyPrecise } from '@/utils/format'
import { cn } from '@/utils/cn'

/*
 * The panels of a Branch Admin's POS dashboard (pages/PosDashboardPage.jsx).
 * Each takes the slice of GET /kiosk/dashboard it shows plus `isLoading`.
 */

const shortDay = (iso) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
const timeOf = (value) =>
  new Date(value).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true })

function ViewAll({ to, children }) {
  return (
    <Link
      to={to}
      className="text-primary-text hover:text-primary-hover inline-flex items-center gap-1 text-xs font-medium"
    >
      {children} <ArrowRight size={13} />
    </Link>
  )
}

/** Daily till takings over the last N days. */
export function SalesTrendCard({ daily, isLoading }) {
  const data = (daily ?? []).map((d) => ({ ...d, label: shortDay(d.date) }))
  const hasData = data.some((d) => d.sales > 0)

  return (
    <Card className="h-full">
      <Card.Header>
        <Card.Title><Link to={ROUTES.KIOSK} className="hover:text-primary-text hover:underline">Till sales</Link></Card.Title>
        <span className="text-xs text-gray-400">Last {data.length || 14} days</span>
      </Card.Header>
      <Card.Body>
        {isLoading ? (
          <Skeleton className="h-[260px] w-full" />
        ) : !hasData ? (
          <EmptyState
            icon={TrendingUp}
            title="No till sales yet"
            description="Bills rung up on this branch's POS will chart here."
          />
        ) : (
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={data} margin={{ top: 4, right: 8, left: -8, bottom: 0 }}>
              <defs>
                <linearGradient id="posSalesFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#e6007e" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#e6007e" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: CHART_AXIS_TEXT }}
                axisLine={false}
                tickLine={false}
                interval="preserveStartEnd"
              />
              <YAxis
                tick={{ fontSize: 11, fill: CHART_AXIS_TEXT }}
                axisLine={false}
                tickLine={false}
                width={70}
                tickFormatter={(v) => formatCurrency(v)}
              />
              <Tooltip
                contentStyle={CHART_TOOLTIP_STYLE}
                formatter={(value, name) =>
                  name === 'sales' ? [formatCurrency(value), 'Sales'] : [value, 'Bills']
                }
                labelFormatter={(label, payload) => {
                  const bills = payload?.[0]?.payload?.bills ?? 0
                  return `${label} · ${bills} bill${bills === 1 ? '' : 's'}`
                }}
              />
              <Area
                type="monotone"
                dataKey="sales"
                stroke="#e6007e"
                strokeWidth={2}
                fill="url(#posSalesFill)"
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </Card.Body>
    </Card>
  )
}

const METHOD_COLORS = {
  cash: 'bg-emerald-500',
  card: 'bg-blue-500',
  bank_transfer: 'bg-violet-500',
  online: 'bg-amber-500',
}

/** Today's money in, per payment method — what the drawer and card machine should hold. */
export function TakingsCard({ byMethod, collected, isLoading }) {
  const rows = byMethod ?? []
  const max = Math.max(1, ...rows.map((r) => r.amount))

  return (
    <Card className="h-full">
      <Card.Header>
        <Card.Title><Link to={dashboardHref(ROUTES.FINANCE, { tab: 'payments', status: 'completed', ...dashboardDates('today') })} className="hover:text-primary-text hover:underline">Today&apos;s takings</Link></Card.Title>
        <Wallet size={16} className="text-gray-400" />
      </Card.Header>
      <Card.Body className="space-y-4">
        {isLoading ? (
          <Skeleton className="h-[220px] w-full" />
        ) : (
          <>
            {rows.map((row) => (
              <div key={row.method}>
                <div className="flex items-baseline justify-between text-sm">
                  <span className="font-medium text-gray-700">{row.label}</span>
                  <span className="font-semibold text-gray-900">{formatCurrency(row.amount)}</span>
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-gray-100">
                    <div
                      className={cn(
                        'h-full rounded-full',
                        METHOD_COLORS[row.method] ?? 'bg-primary',
                      )}
                      style={{ width: `${(row.amount / max) * 100}%` }}
                    />
                  </div>
                  <span className="w-14 text-right text-xs text-gray-400">
                    {row.count} {row.count === 1 ? 'bill' : 'bills'}
                  </span>
                </div>
              </div>
            ))}
            <div className="flex items-baseline justify-between border-t border-gray-100 pt-3 text-sm">
              <span className="text-gray-500">Total collected</span>
              <span className="text-lg font-semibold text-gray-900">
                {formatCurrency(collected)}
              </span>
            </div>
          </>
        )}
      </Card.Body>
    </Card>
  )
}

/** A short leaderboard with proportional bars (best sellers, artists, POS logins). */
export function RankedCard({
  title,
  to,
  subtitle,
  rows,
  valueOf,
  metaOf,
  labelOf,
  isLoading,
  emptyTitle,
  icon,
}) {
  const items = rows ?? []
  const max = Math.max(1, ...items.map(valueOf))

  return (
    <Card className="h-full">
      <Card.Header>
        <Card.Title>{to ? <Link to={to} className="hover:text-primary-text hover:underline">{title}</Link> : title}</Card.Title>
        {subtitle && <span className="text-xs text-gray-400">{subtitle}</span>}
      </Card.Header>
      <Card.Body>
        {isLoading ? (
          <Skeleton className="h-[200px] w-full" />
        ) : items.length === 0 ? (
          <EmptyState icon={icon} title={emptyTitle} className="py-10" />
        ) : (
          <ol className="space-y-3.5">
            {items.map((row, index) => (
              <li key={`${labelOf(row)}-${index}`}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate font-medium text-gray-800">
                    <span className="mr-2 text-xs text-gray-400">{index + 1}</span>
                    {labelOf(row)}
                  </span>
                  <span className="shrink-0 font-semibold text-gray-900">
                    {formatCurrency(valueOf(row))}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-gray-100">
                    <div
                      className="bg-primary h-full rounded-full"
                      style={{ width: `${(valueOf(row) / max) * 100}%` }}
                    />
                  </div>
                  <span className="w-20 text-right text-xs text-gray-400">{metaOf(row)}</span>
                </div>
              </li>
            ))}
          </ol>
        )}
      </Card.Body>
    </Card>
  )
}

const STATUS_CHIPS = [
  ['pending', 'Pending', 'bg-amber-50 text-amber-700'],
  ['approved', 'Confirmed', 'bg-blue-50 text-blue-700'],
  ['completed', 'Done', 'bg-green-50 text-green-700'],
  ['no_show', 'No-show', 'bg-gray-100 text-gray-600'],
]

/** Today's appointment counts and who's still to come. */
export function AppointmentsTodayCard({ counts, upcoming, isLoading, appointmentsHref }) {
  return (
    <Card className="h-full">
      <Card.Header>
        <Card.Title><Link to={dashboardHref(appointmentsHref, dashboardDates('today'))} className="hover:text-primary-text hover:underline">Today&apos;s appointments</Link></Card.Title>
        <ViewAll to={appointmentsHref}>Appointments</ViewAll>
      </Card.Header>
      <Card.Body>
        {isLoading ? (
          <Skeleton className="h-[240px] w-full" />
        ) : (
          <>
            <div className="grid grid-cols-4 gap-2">
              {STATUS_CHIPS.map(([key, label, tone]) => (
                <Link key={key} to={dashboardHref(appointmentsHref, { status: key, ...dashboardDates('today') })} className={cn('rounded-lg px-2 py-2.5 text-center hover:ring-1 hover:ring-current focus-visible:ring-2', tone)}>
                  <p className="text-lg leading-none font-semibold">{counts?.[key] ?? 0}</p>
                  <p className="mt-1 text-[11px] font-medium">{label}</p>
                </Link>
              ))}
            </div>

            <p className="mt-5 mb-2 text-xs font-semibold tracking-wide text-gray-400 uppercase">
              Still to come
            </p>
            {(upcoming ?? []).length === 0 ? (
              <p className="rounded-lg bg-gray-50 px-3 py-4 text-center text-sm text-gray-500">
                Nothing else booked for today.
              </p>
            ) : (
              <ul className="divide-y divide-gray-100">
                {upcoming.map((appt) => (
                  <li key={appt.uuid} className="flex items-center gap-3 py-2.5">
                    <span className="w-16 shrink-0 text-sm font-semibold text-gray-900">
                      {timeOf(appt.scheduled_at)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-gray-800">
                        {appt.customer ?? 'Client'}
                      </p>
                      <p className="truncate text-xs text-gray-500">
                        {[appt.service, appt.staff && `with ${appt.staff}`]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                    <Badge variant={appt.status === 'approved' ? 'info' : 'warning'}>
                      {appt.status === 'approved' ? 'Confirmed' : 'Pending'}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </Card.Body>
    </Card>
  )
}

const BILL_STATUS = {
  paid: ['success', 'Paid'],
  partially_paid: ['info', 'Part paid'],
  unpaid: ['warning', 'Unpaid'],
  refunded: ['default', 'Refunded'],
}

/** The latest bills off the till. */
export function RecentBillsCard({ bills, isLoading, allBillsHref }) {
  return (
    <Card className="h-full">
      <Card.Header>
        <Card.Title><Link to={allBillsHref} className="hover:text-primary-text hover:underline">Latest bills</Link></Card.Title>
        <ViewAll to={allBillsHref}>All POS bills</ViewAll>
      </Card.Header>
      <Card.Body>
        {isLoading ? (
          <Skeleton className="h-[240px] w-full" />
        ) : (bills ?? []).length === 0 ? (
          <EmptyState
            icon={Receipt}
            title="No bills yet"
            description="Sales rung up on the POS app show up here."
            className="py-10"
          />
        ) : (
          <ul className="divide-y divide-gray-100">
            {bills.map((bill) => {
              const [variant, label] = bill.is_voided
                ? ['default', 'Void']
                : (BILL_STATUS[bill.payment_status] ?? ['default', bill.payment_status])

              return (
                <li
                  key={bill.uuid}
                  className={cn('flex items-center gap-3 py-2.5', bill.is_voided && 'opacity-60')}
                >
                  <div className="min-w-0 flex-1">
                    <p
                      className={cn(
                        'truncate text-sm font-medium text-gray-900',
                        bill.is_voided && 'line-through',
                      )}
                    >
                      {bill.invoice_number}
                    </p>
                    <p className="truncate text-xs text-gray-500">
                      {[bill.customer, timeOf(bill.created_at), bill.cashier]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold text-gray-900">
                    {formatCurrencyPrecise(bill.total)}
                  </span>
                  <Badge variant={variant}>{label}</Badge>
                </li>
              )
            })}
          </ul>
        )}
      </Card.Body>
    </Card>
  )
}
