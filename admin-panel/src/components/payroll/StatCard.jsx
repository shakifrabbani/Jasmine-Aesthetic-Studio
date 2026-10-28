import { cn } from '@/utils/cn'

/** One headline number — used by the payroll and payroll-report summary rows. */
export function StatCard({ label, value, hint, tone = 'default' }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm print:shadow-none">
      <p className="text-xs font-medium uppercase tracking-wide text-gray-500">{label}</p>
      <p
        className={cn(
          'mt-1 text-xl font-semibold',
          tone === 'danger' && 'text-red-600',
          tone === 'success' && 'text-green-600',
          tone === 'warning' && 'text-amber-600',
          tone === 'default' && 'text-gray-900',
        )}
      >
        {value}
      </p>
      {hint && <p className="mt-0.5 text-xs text-gray-400">{hint}</p>}
    </div>
  )
}
