import { Check, MapPin } from 'lucide-react'
import { Skeleton } from '@/components/ui'
import { getTodayHoursLabel } from '@/utils/businessHours'
import { cn } from '@/utils/cn'

/**
 * Booking form's first step — which branch the guest is booking at. A
 * radio group of cards (name, area, today's hours) rather than a dropdown:
 * there are only ever a handful of branches and the location is the single
 * most important thing to get right. BookingForm skips this entirely when
 * the salon has just one active branch.
 * @param {{uuid:string, name:string, city?:string, address?:string, business_hours?:object}[]} branches
 * @param {string} value selected branch uuid, or ''
 * @param {(uuid: string) => void} onChange
 */
export function BranchPicker({ branches, value, onChange, isLoading }) {
  if (isLoading) {
    return (
      <div className="grid gap-3 sm:grid-cols-2">
        <Skeleton className="h-20 w-full rounded-lg" />
        <Skeleton className="h-20 w-full rounded-lg" />
      </div>
    )
  }

  return (
    <div role="radiogroup" aria-label="Choose a branch" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {branches.map((branch) => {
        const selected = branch.uuid === value
        const hours = getTodayHoursLabel(branch.business_hours)
        const area = [branch.address, branch.city].filter(Boolean).join(', ')

        return (
          <button
            key={branch.uuid}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(branch.uuid)}
            className={cn(
              'relative flex w-full min-w-0 items-start gap-3 rounded-lg border px-4 py-3 text-left transition-colors',
              selected
                ? 'border-primary bg-primary-tint ring-primary/30 ring-2'
                : 'hover:border-primary/50 border-neutral-200 bg-white',
            )}
          >
            <MapPin size={18} className="text-primary-text mt-0.5 shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-black">{branch.name}</span>
              {area && <span className="block truncate text-xs text-neutral-500">{area}</span>}
              {hours && <span className="mt-0.5 block text-xs text-neutral-500">{hours}</span>}
            </span>
            {selected && (
              <span className="bg-primary flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-white">
                <Check size={13} strokeWidth={3} />
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
