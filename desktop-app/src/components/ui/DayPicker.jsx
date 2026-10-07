import { ChevronLeft, ChevronRight } from 'lucide-react'
import { formatDayLabel, localDateIso, shiftDate } from '../../lib/format'

/** ‹ Today › with a native date input — the day switcher used across the till. */
export function DayPicker({ value, onChange, allowFuture = true }) {
  const today = localDateIso()
  const canGoForward = allowFuture || value < today

  return (
    <div className="flex items-center gap-1 rounded-xl border border-neutral-200 bg-white p-1">
      <button type="button" onClick={() => onChange(shiftDate(value, -1))} className="rounded-lg p-2 text-neutral-500 hover:bg-neutral-100" aria-label="Previous day">
        <ChevronLeft size={18} />
      </button>
      <label className="relative cursor-pointer px-2 text-sm font-semibold text-neutral-800">
        {formatDayLabel(value)}
        <input
          type="date"
          value={value}
          max={allowFuture ? undefined : today}
          onChange={(e) => e.target.value && onChange(e.target.value)}
          className="absolute inset-0 cursor-pointer opacity-0"
          aria-label="Pick a date"
        />
      </label>
      <button
        type="button"
        onClick={() => canGoForward && onChange(shiftDate(value, 1))}
        disabled={!canGoForward}
        className="rounded-lg p-2 text-neutral-500 hover:bg-neutral-100 disabled:opacity-30"
        aria-label="Next day"
      >
        <ChevronRight size={18} />
      </button>
      {value !== today && (
        <button type="button" onClick={() => onChange(today)} className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-primary-text hover:bg-primary-tint">
          Today
        </button>
      )}
    </div>
  )
}
