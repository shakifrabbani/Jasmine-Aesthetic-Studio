import { CalendarHeart, Clock, MapPin, Navigation, Phone } from 'lucide-react'
import { ROUTES } from '@/constants/routes'
import { Button } from '@/components/ui'
import { getTodayHoursLabel } from '@/utils/businessHours'
import { cn } from '@/utils/cn'
import { branchDirectionsUrl } from '@/utils/branches'

/**
 * One branch in the "Visit Us" list — where it is, today's hours, a tap-to-
 * call number, and the two things a visitor actually wants to do: book there
 * or get directions. Clicking the card itself focuses it on the map.
 */
export function BranchCard({ branch, isActive, onSelect }) {
  const hours = getTodayHoursLabel(branch.business_hours)
  const location = [branch.address, branch.city].filter(Boolean).join(', ')

  return (
    <article
      className={cn(
        'rounded-lg border bg-white p-5 transition-all',
        isActive ? 'border-primary shadow-soft ring-primary/20 ring-2' : 'border-neutral-200 hover:border-primary/40',
      )}
    >
      <button type="button" onClick={onSelect} aria-pressed={isActive} className="block w-full text-left">
        <h3 className="font-display text-xl font-semibold text-black">{branch.name}</h3>
        <ul className="mt-3 flex flex-col gap-2 text-sm text-neutral-500">
          {location && (
            <li className="flex items-start gap-2">
              <MapPin size={16} className="text-primary-text mt-0.5 shrink-0" />
              {location}
            </li>
          )}
          {hours && (
            <li className="flex items-start gap-2">
              <Clock size={16} className="text-primary-text mt-0.5 shrink-0" />
              {hours}
            </li>
          )}
        </ul>
      </button>

      {branch.phone && (
        <a
          href={`tel:${branch.phone.replace(/[^\d+]/g, '')}`}
          className="mt-2 flex items-center gap-2 text-sm font-medium text-black hover:underline"
        >
          <Phone size={16} className="text-primary-text shrink-0" />
          {branch.phone}
        </a>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <Button to={`${ROUTES.BOOK}?branch=${branch.slug || branch.uuid}`} variant="primary" size="sm" className="gap-1.5">
          <CalendarHeart size={15} />
          Book here
        </Button>
        <Button href={branchDirectionsUrl(branch)} variant="secondary" size="sm" className="gap-1.5" target="_blank" rel="noopener noreferrer">
          <Navigation size={15} />
          Directions
        </Button>
      </div>
    </article>
  )
}
