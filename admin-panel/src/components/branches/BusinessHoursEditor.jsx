import { cn } from '@/utils/cn'
import { DEFAULT_BRANCH_HOURS, WEEK_DAYS } from '@/components/branches/businessHours'

/**
 * Seven rows of open/close times with a per-day "Closed" switch. Controlled:
 * `value` is the {monday: {open, close, closed}, ...} map the API stores on a
 * branch (same shape as Website Settings' business hours).
 */
export function BusinessHoursEditor({ value, onChange, errors = {} }) {
  const hours = value ?? DEFAULT_BRANCH_HOURS

  const update = (day, patch) => onChange({ ...hours, [day]: { ...hours[day], ...patch } })

  return (
    <div className="divide-y divide-gray-100 rounded-lg border border-gray-200">
      {WEEK_DAYS.map((day) => {
        const row = hours[day] ?? { open: '11:00', close: '21:00', closed: false }
        const error = errors[`business_hours.${day}.open`] ?? errors[`business_hours.${day}.close`]

        return (
          <div key={day} className="px-3 py-2">
            <div className="flex items-center gap-3">
              <span className="w-24 shrink-0 text-sm font-medium capitalize text-gray-700">{day}</span>
              <label className="flex shrink-0 items-center gap-1.5 text-xs text-gray-500">
                <input
                  type="checkbox"
                  checked={!row.closed}
                  onChange={(e) => update(day, { closed: !e.target.checked })}
                  className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary/30"
                />
                Open
              </label>
              <div className={cn('flex flex-1 items-center gap-2', row.closed && 'pointer-events-none opacity-40')}>
                <input
                  type="time"
                  value={row.open ?? ''}
                  onChange={(e) => update(day, { open: e.target.value })}
                  className="h-9 w-full min-w-0 rounded-md border border-gray-300 px-2 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
                  aria-label={`${day} opening time`}
                />
                <span className="text-xs text-gray-400">to</span>
                <input
                  type="time"
                  value={row.close ?? ''}
                  onChange={(e) => update(day, { close: e.target.value })}
                  className="h-9 w-full min-w-0 rounded-md border border-gray-300 px-2 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
                  aria-label={`${day} closing time`}
                />
              </div>
            </div>
            {error && <p className="mt-1 pl-24 text-xs text-red-600">{error}</p>}
          </div>
        )
      })}
    </div>
  )
}
