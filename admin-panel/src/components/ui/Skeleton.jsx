import { cn } from '@/utils/cn'

export function Skeleton({ className, ...props }) {
  return <div className={cn('animate-pulse rounded-md bg-gray-200', className)} {...props} />
}

export function SkeletonTable({ rows = 5, columns = 4 }) {
  return (
    <div className="w-full overflow-hidden rounded-xl border border-gray-200">
      <div className="border-b border-gray-200 bg-gray-50 px-4 py-3">
        <Skeleton className="h-3 w-24" />
      </div>
      <div className="divide-y divide-gray-100">
        {Array.from({ length: rows }).map((_, row) => (
          <div key={row} className="flex items-center gap-6 px-4 py-3">
            {Array.from({ length: columns }).map((_, col) => (
              <Skeleton key={col} className="h-3 flex-1" />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
