import { Store } from 'lucide-react'
import { cn } from '@/utils/cn'

/**
 * Compact "which branch" label for list rows — shown when the Super Admin is
 * looking across all branches (see useBranchFocus().showBranchColumn).
 */
export function BranchBadge({ branch, className }) {
  if (!branch) return <span className="text-xs text-gray-400">—</span>

  return (
    <span
      title={branch.name}
      className={cn(
        'inline-flex max-w-[11rem] items-center gap-1.5 rounded-full border border-primary/15 bg-primary-tint px-2 py-0.5 text-xs font-medium text-primary-text',
        className,
      )}
    >
      <Store size={11} className="shrink-0" />
      <span className="truncate">{branch.name}</span>
    </span>
  )
}
