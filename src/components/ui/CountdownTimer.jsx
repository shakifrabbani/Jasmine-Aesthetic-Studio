import { useCountdown } from '@/hooks/useCountdown'
import { cn } from '@/utils/cn'

const UNITS = [
  { key: 'days', label: 'Days' },
  { key: 'hours', label: 'Hours' },
  { key: 'minutes', label: 'Minutes' },
  { key: 'seconds', label: 'Seconds' },
]

/**
 * Live digit-box countdown display, ticking down to `targetDate`.
 * @param {Date} targetDate
 */
export function CountdownTimer({ targetDate, className }) {
  const timeLeft = useCountdown(targetDate)

  return (
    <div className={cn('flex gap-3 sm:gap-4', className)}>
      {UNITS.map((unit) => (
        <div
          key={unit.key}
          className="flex w-16 flex-col items-center gap-1 rounded-lg border border-primary/20 dark:border-white/15 bg-white dark:bg-white/5 py-3 backdrop-blur-sm sm:w-20"
        >
          <span className="text-primary text-2xl font-semibold tabular-nums sm:text-3xl">
            {String(timeLeft[unit.key]).padStart(2, '0')}
          </span>
          <span className="text-[10px] tracking-wide text-neutral-500 dark:text-white/50 uppercase sm:text-xs">
            {unit.label}
          </span>
        </div>
      ))}
    </div>
  )
}
