import { DashboardLink } from '@/components/dashboard/DashboardLink'
import { motion } from 'framer-motion'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/utils/cn'

const TONES = {
  primary: 'bg-primary-tint text-primary-hover',
  green: 'bg-green-50 text-green-600',
  rose: 'bg-primary-soft/60 text-primary',
  amber: 'bg-amber-50 text-amber-600',
  red: 'bg-red-50 text-red-600',
  gray: 'bg-gray-100 text-gray-600',
}

export function StatCard({
  label,
  value,
  icon: Icon,
  tone = 'primary',
  hint,
  isLoading,
  index = 0,
  to,
  allBranches = false,
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.04, 0.3) }}
      className={cn(
        'border-clinic-line relative overflow-hidden rounded-2xl border bg-white p-4 shadow-[0_2px_14px_rgba(69,8,15,0.06)] sm:p-5',
        to && 'transition-shadow hover:shadow-[0_6px_20px_rgba(69,8,15,0.12)]',
      )}
    >
      {to && (
        <DashboardLink
          to={to}
          allBranches={allBranches}
          className="focus-visible:ring-primary absolute inset-0 z-10 rounded-xl focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
        >
          <span className="sr-only">View {label}</span>
        </DashboardLink>
      )}
      <svg
        aria-hidden
        viewBox="0 0 200 70"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-12 w-full text-[#ebcfc9]/45"
      >
        <path d="M0 70 C60 66 90 52 120 40 C150 26 170 34 200 16 L200 70 Z" fill="currentColor" />
      </svg>
      <div className="relative flex items-start gap-3">
        <span className={cn('shrink-0 rounded-lg p-2', TONES[tone])}>
          <Icon size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm text-gray-500">{label}</p>
          {isLoading ? (
            <Skeleton className="mt-1.5 h-6 w-24" />
          ) : (
            <p className="truncate text-xl font-semibold text-gray-900">{value}</p>
          )}
          {hint && !isLoading && <p className="mt-0.5 truncate text-xs text-gray-400">{hint}</p>}
        </div>
      </div>
    </motion.div>
  )
}
