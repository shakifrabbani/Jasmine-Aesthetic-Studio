import { useDispatch } from 'react-redux'
import { useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Check, ChevronDown, Layers, Settings2, Store } from 'lucide-react'
import { Dropdown } from '@/components/ui/Dropdown'
import { selectBranch } from '@/features/branch/branchSlice'
import { useBranchFocus } from '@/hooks/useBranches'
import { ROUTES } from '@/constants/routes'
import { cn } from '@/utils/cn'

/**
 * The Super Admin's lens over the business: "All branches" or one branch.
 * Switching re-points every API call (X-Branch header) and refetches every
 * cached query, so dashboards, appointments, sales, staff and reports all
 * follow the selection at once.
 */
export function BranchSwitcher() {
  const dispatch = useDispatch()
  const queryClient = useQueryClient()
  const { branches, selectedBranch, isAllBranches } = useBranchFocus()

  const choose = (uuid, close) => {
    close()
    if ((uuid ?? null) === (selectedBranch?.uuid ?? null)) return
    dispatch(selectBranch(uuid))
    // Everything branch-scoped is now stale; the branch list itself isn't.
    queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] !== 'branches' })
  }

  return (
    <Dropdown
      align="right"
      trigger={({ toggle, isOpen }) => (
        <button
          type="button"
          onClick={toggle}
          aria-expanded={isOpen}
          className={cn(
            'flex h-9 items-center gap-2 rounded-full border px-3 text-sm font-medium transition-colors',
            isAllBranches
              ? 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
              : 'border-primary/30 bg-primary-tint text-primary-text hover:bg-primary-soft',
          )}
        >
          {isAllBranches ? <Layers size={16} /> : <Store size={16} />}
          <span className="hidden max-w-[9rem] truncate sm:inline sm:max-w-[14rem]">
            {isAllBranches ? 'All branches' : selectedBranch.name}
          </span>
          <ChevronDown size={14} className="opacity-60" />
        </button>
      )}
    >
      {({ close }) => (
        <div className="py-1">
          <p className="px-4 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-gray-400">Viewing</p>
          <BranchOption
            icon={Layers}
            label="All branches"
            hint="Combined view of every branch"
            isActive={isAllBranches}
            onClick={() => choose(null, close)}
          />
          <div className="my-1 border-t border-gray-100" />
          <div className="max-h-72 overflow-y-auto">
            {branches.map((branch) => (
              <BranchOption
                key={branch.uuid}
                icon={Store}
                label={branch.name}
                hint={[branch.code, branch.city, branch.status === 'inactive' ? 'Inactive' : null].filter(Boolean).join(' · ')}
                isActive={selectedBranch?.uuid === branch.uuid}
                isMuted={branch.status === 'inactive'}
                onClick={() => choose(branch.uuid, close)}
              />
            ))}
            {branches.length === 0 && <p className="px-4 py-3 text-sm text-gray-500">No branches yet.</p>}
          </div>
          <div className="mt-1 border-t border-gray-100">
            <Link
              to={ROUTES.BRANCHES}
              onClick={close}
              className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-gray-600 hover:bg-gray-50"
            >
              <Settings2 size={15} />
              Manage branches
            </Link>
          </div>
        </div>
      )}
    </Dropdown>
  )
}

function BranchOption({ icon: Icon, label, hint, isActive, isMuted, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex w-full items-center gap-3 px-4 py-2 text-left hover:bg-gray-50',
        isActive && 'bg-primary-tint/60',
      )}
    >
      <span
        className={cn(
          'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
          isActive ? 'bg-primary text-white' : 'bg-gray-100 text-gray-500',
        )}
      >
        <Icon size={15} />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn('block truncate text-sm font-medium', isMuted ? 'text-gray-400' : 'text-gray-900')}>{label}</span>
        {hint && <span className="block truncate text-xs text-gray-500">{hint}</span>}
      </span>
      {isActive && <Check size={16} className="shrink-0 text-primary" />}
    </button>
  )
}
