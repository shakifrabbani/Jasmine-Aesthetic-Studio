import { forwardRef, useId } from 'react'
import { Calendar } from 'lucide-react'
import { cn } from '@/utils/cn'

/**
 * Thin styled wrapper around the browser's native date/datetime-local
 * input — matches Input.jsx's visual language rather than pulling in a
 * calendar-picker library the stack doesn't otherwise have. `type`
 * defaults to "date"; pass type="datetime-local" for a time-aware field
 * (e.g. an offer's starts_at/ends_at).
 */
export const DatePicker = forwardRef(function DatePicker(
  { label, error, helperText, type = 'date', className, id, ...props },
  ref,
) {
  const generatedId = useId()
  const inputId = id ?? generatedId

  return (
    <div className="w-full">
      {label && (
        <label htmlFor={inputId} className="mb-1 block text-sm font-medium text-gray-700">
          {label}
        </label>
      )}
      <div className="relative">
        <input
          ref={ref}
          id={inputId}
          type={type}
          className={cn(
            'h-10 w-full rounded-lg border bg-white px-3 pr-9 text-sm text-gray-900',
            'focus:outline-none focus:ring-2 focus:ring-primary/30',
            error ? 'border-red-400 focus:border-red-500' : 'border-gray-300 focus:border-primary',
            'disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-400',
            className,
          )}
          aria-invalid={Boolean(error)}
          {...props}
        />
        <Calendar size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" />
      </div>
      {error ? (
        <p className="mt-1 text-xs text-red-600">{error}</p>
      ) : (
        helperText && <p className="mt-1 text-xs text-gray-500">{helperText}</p>
      )}
    </div>
  )
})
