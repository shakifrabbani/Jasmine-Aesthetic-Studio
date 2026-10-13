import { DashboardLink } from '@/components/dashboard/DashboardLink'
import { motion } from 'framer-motion'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/utils/cn'

const TONES = {
  primary: 'bg-primary-tint text-primary-hover',
  green: 'bg-green-50 text-green-600',
  blue: 'bg-blue-50 text-blue-600',
  amber: 'bg-amber-50 text-amber-600',
  red: 'bg-red-50 text-red-600',
  gray: 'bg-gray-100 text-gray-600',
}

export function StatCard({ label, value, icon: Icon, tone = 'primary', hint, isLoading, index = 0, to, allBranches = false }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.04, 0.3) }}
      className={cn('relative rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5', to && 'transition-colors hover:border-primary/50 hover:bg-primary-tint/20')}
    >
      {to && <DashboardLink to={to} allBranches={allBranches} className="absolute inset-0 z-10 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"><span className="sr-only">View {label}</span></DashboardLink>}
      <div className="flex items-start gap-3">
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
