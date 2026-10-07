import { ArrowRight, CalendarClock, Store, Users } from 'lucide-react'
import { Card, Skeleton, EmptyState } from '@/components/ui'
import { useBranchOverview, useOpenBranch } from '@/hooks/useBranches'
import { formatCurrency } from '@/utils/format'
import { cn } from '@/utils/cn'

/**
 * Every branch side by side — today's sales, this month's sales/expenses/
 * profit, appointment pipeline, team size. Always compares ALL branches,
 * whatever the switcher is set to. "Open" focuses the switcher on that
 * branch so the rest of the panel drills into it.
 */
export function BranchOverview({ title = 'Branch performance' }) {
  const { data: rows = [], isLoading } = useBranchOverview()
  const openBranch = useOpenBranch()
  // Already on the dashboard — just narrow it to that branch.
  const focus = (uuid) => openBranch(uuid, { goToDashboard: false })

  const bestMonth = Math.max(0, ...rows.map((row) => row.month_sales))

  return (
    <Card>
      <Card.Header>
        <Card.Title>{title}</Card.Title>
        <span className="text-xs text-gray-400">Sales = invoices issued (POS + admin)</span>
      </Card.Header>
      <Card.Body>
        {isLoading ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-44 w-full rounded-xl" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState title="No branches yet" description="Create your first branch to start tracking its performance." />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {rows.map((row) => {
              const isInactive = row.branch.status === 'inactive'
              const share = bestMonth > 0 ? Math.round((row.month_sales / bestMonth) * 100) : 0

              return (
                <div
                  key={row.branch.uuid}
                  className={cn(
                    'flex flex-col rounded-xl border p-4 transition-shadow hover:shadow-md',
                    isInactive ? 'border-gray-200 bg-gray-50' : 'border-primary/15 bg-gradient-to-br from-white to-primary-tint/50',
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', isInactive ? 'bg-gray-200 text-gray-500' : 'bg-primary text-white')}>
                        <Store size={17} />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-gray-900">{row.branch.name}</p>
                        <p className="text-xs text-gray-500">{[row.branch.code, row.branch.city].filter(Boolean).join(' · ')}{isInactive && ' · Inactive'}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => focus(row.branch.uuid)}
                      className="flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-primary-text hover:bg-primary-tint"
                    >
                      Open <ArrowRight size={13} />
                    </button>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <Metric label="Today's sales" value={formatCurrency(row.today_sales)} />
                    <Metric label="Collected today" value={formatCurrency(row.today_collected)} />
                    <Metric label="This month" value={formatCurrency(row.month_sales)} />
                    <Metric
                      label="Month profit"
                      value={formatCurrency(row.month_profit)}
                      tone={row.month_profit < 0 ? 'text-red-600' : 'text-green-700'}
                    />
                  </div>

                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-gray-100" title={`${share}% of the top branch's monthly sales`}>
                    <div className="h-full rounded-full bg-primary" style={{ width: `${share}%` }} />
                  </div>

                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                    <span className="flex items-center gap-1"><CalendarClock size={13} /> {row.today_appointments} today · {row.pending_appointments} pending</span>
                    <span className="flex items-center gap-1"><Users size={13} /> {row.active_staff} staff</span>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Card.Body>
    </Card>
  )
}

function Metric({ label, value, tone = 'text-gray-900' }) {
  return (
    <div>
      <p className="text-[11px] uppercase tracking-wide text-gray-400">{label}</p>
      <p className={cn('truncate text-base font-semibold', tone)}>{value}</p>
    </div>
  )
}
