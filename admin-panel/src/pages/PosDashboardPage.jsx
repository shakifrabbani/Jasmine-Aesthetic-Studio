import { dashboardDates, dashboardHref } from '@/utils/dashboardLinks'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  Calculator,
  CalendarRange,
  DollarSign,
  KeyRound,
  Receipt,
  Sparkles,
  UserRound,
  Users,
  Wallet,
} from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { StatCard } from '@/components/dashboard/StatCard'
import {
  AppointmentsTodayCard,
  RankedCard,
  RecentBillsCard,
  SalesTrendCard,
  TakingsCard,
} from '@/components/pos-dashboard/PosDashboardPanels'
import { usePosDashboard } from '@/hooks/useKiosk'
import { useRole } from '@/hooks/useRole'
import { useBranchFocus } from '@/hooks/useBranches'
import { ROUTES } from '@/constants/routes'
import { formatCurrency } from '@/utils/format'

/** 30s keeps it near-live for a front-desk screen without tripping Hostinger's hourly connection cap. */
const REFRESH_MS = 30000

function vsYesterday(today, yesterday) {
  if (!yesterday) return 'No sales yesterday'
  const change = Math.round(((today - yesterday) / yesterday) * 100)
  return `${change >= 0 ? '▲' : '▼'} ${Math.abs(change)}% vs yesterday (${formatCurrency(yesterday)})`
}

/**
 * A Branch Admin's home screen: their branch's till — today's takings, the
 * trend, best sellers, who sold what, today's appointments and the latest
 * bills. The salon-wide dashboard is the Super Admin's (DashboardPage);
 * the API refuses it to Branch Admins as well. The Super Admin sees the same
 * page for a branch they open (DashboardPage → BranchDashboard, `embedded`).
 */
export function PosDashboardPage({ embedded = false }) {
  const { user, ownBranch } = useRole()
  const { selectedBranchUuid } = useBranchFocus()
  const { data, isLoading, isError, error } = usePosDashboard(14, selectedBranchUuid, {
    refetchInterval: REFRESH_MS,
  })
  const today = data?.today
  // Every figure here is till sales only, so each card opens that same set.
  const invoicesHref = (filters) => dashboardHref(ROUTES.INVOICES, { source: 'kiosk', ...filters })
  const branchName = data?.branch?.name ?? ownBranch?.name ?? 'Your branch'

  const cards = [
    {
      to: invoicesHref(dashboardDates('today')),
      label: "Today's sales",
      value: formatCurrency(today?.sales),
      hint: data ? vsYesterday(today.sales, data.yesterday_sales) : undefined,
      icon: DollarSign,
      tone: 'primary',
    },
    {
      to: invoicesHref(dashboardDates('today')),
      label: 'Bills today',
      value: today?.bills ?? 0,
      hint: today
        ? today.voided
          ? `${today.voided} voided today`
          : 'Rung up on the POS'
        : undefined,
      icon: Receipt,
      tone: 'rose',
    },
    {
      to: invoicesHref(dashboardDates('today')),
      label: 'Average bill',
      value: formatCurrency(today?.average_bill),
      hint: today ? `Discounts given: ${formatCurrency(today.discounts)}` : undefined,
      icon: Calculator,
      tone: 'gray',
    },
    {
      to: dashboardHref(ROUTES.FINANCE, { tab: 'payments', status: 'completed', ...dashboardDates('today') }),
      label: 'Collected today',
      value: formatCurrency(today?.collected),
      hint: 'Cash, card, bank & online',
      icon: Wallet,
      tone: 'green',
    },
    {
      to: invoicesHref(dashboardDates('month')),
      label: 'This month',
      value: formatCurrency(data?.month_sales),
      hint: data ? `This week: ${formatCurrency(data.week_sales)}` : undefined,
      icon: CalendarRange,
      tone: 'rose',
    },
    {
      to: invoicesHref({ status: 'due' }),
      label: 'Outstanding',
      value: formatCurrency(data?.outstanding),
      hint: data
        ? `${data.unpaid_count} unpaid bill${data.unpaid_count === 1 ? '' : 's'}`
        : undefined,
      icon: AlertCircle,
      tone: 'amber',
    },
  ]

  return (
    <div className="space-y-6">
      {/* `embedded`: inside the Super Admin's branch view, which has its own header. */}
      <div className={embedded ? 'hidden' : 'flex flex-wrap items-end justify-between gap-4'}>
        <div>
          <p className="bg-primary-tint text-primary-text inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold">
            <span className="relative flex h-2 w-2">
              <span className="bg-primary absolute inline-flex h-full w-full animate-ping rounded-full opacity-60" />
              <span className="bg-primary relative inline-flex h-2 w-2 rounded-full" />
            </span>
            Live · {branchName} POS
          </p>
          <h1 className="mt-2 text-2xl font-semibold text-gray-900">
            Welcome back{user?.name ? `, ${user.name.split(' ')[0]}` : ''}
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Your branch&apos;s till at a glance — updates every 30 seconds.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            to={ROUTES.KIOSK}
            className="hover:border-primary/40 hover:text-primary-text rounded-lg border border-gray-200 bg-white px-3.5 py-2 text-sm font-medium text-gray-700 shadow-sm"
          >
            All POS bills
          </Link>
          <Link
            to={ROUTES.POS_LOGINS}
            className="bg-primary hover:bg-primary-hover inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium text-white shadow-sm"
          >
            <KeyRound size={15} /> POS logins & app
          </Link>
        </div>
      </div>

      {isError && (
        <Alert variant="danger" title="Couldn't load the POS dashboard">
          {error?.response?.data?.message ?? 'Please check your connection and try again.'}
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((card, i) => (
          <StatCard key={card.label} {...card} isLoading={isLoading} index={i} />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SalesTrendCard daily={data?.daily} isLoading={isLoading} />
        </div>
        <TakingsCard
          byMethod={data?.by_method}
          collected={today?.collected}
          isLoading={isLoading}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <RankedCard
          title="Best sellers"
          to={ROUTES.REPORTS}
          subtitle="This month"
          rows={data?.top_items}
          labelOf={(row) => row.description}
          valueOf={(row) => row.revenue}
          metaOf={(row) => `${row.quantity} sold`}
          emptyTitle="Nothing sold yet this month"
          icon={Sparkles}
          isLoading={isLoading}
        />
        <RankedCard
          title="Nail artists"
          to={ROUTES.STAFF}
          subtitle="Today"
          rows={data?.by_staff}
          labelOf={(row) => row.name}
          valueOf={(row) => row.revenue}
          metaOf={(row) => `${row.services} service${row.services === 1 ? '' : 's'}`}
          emptyTitle="No services done today yet"
          icon={UserRound}
          isLoading={isLoading}
        />
        <RankedCard
          title="POS logins"
          to={ROUTES.POS_LOGINS}
          subtitle="Today"
          rows={data?.by_cashier}
          labelOf={(row) => row.name}
          valueOf={(row) => row.sales}
          metaOf={(row) => `${row.bills} bill${row.bills === 1 ? '' : 's'}`}
          emptyTitle="No bills rung up today yet"
          icon={Users}
          isLoading={isLoading}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <AppointmentsTodayCard
          counts={data?.appointments}
          upcoming={data?.upcoming}
          isLoading={isLoading}
          appointmentsHref={ROUTES.APPOINTMENTS}
        />
        <RecentBillsCard
          bills={data?.recent_sales}
          isLoading={isLoading}
          allBillsHref={ROUTES.KIOSK}
        />
      </div>
    </div>
  )
}
