import { forwardRef, useId } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/utils/cn'

export const Select = forwardRef(function Select(
  { label, error, helperText, options = [], placeholder, className, id, ...props },
  ref,
) {
  const generatedId = useId()
  const inputId = id ?? generatedId

  // `className` sizes the whole control (callers pass width limits like
  // `sm:max-w-[10rem]`). It used to land on the inner <select>, leaving the
  // wrapper full-width — filters stacked one per row with the chevron
  // floating at the far edge.
  return (
    <div className={cn('w-full', className)}>
      {label && (
        <label htmlFor={inputId} className="mb-1 block text-sm font-medium text-gray-700">
          {label}
        </label>
      )}
      <div className="relative">
        <select
          ref={ref}
          id={inputId}
          className={cn(
            'h-10 w-full appearance-none rounded-lg border bg-white px-3 pr-9 text-sm text-gray-900',
            'focus:outline-none focus:ring-2 focus:ring-primary/30',
            error ? 'border-red-400 focus:border-red-500' : 'border-gray-300 focus:border-primary',
            'disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-400',
          )}
          aria-invalid={Boolean(error)}
          {...props}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown
          size={16}
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
        />
      </div>
      {error ? (
        <p className="mt-1 text-xs text-red-600">{error}</p>
      ) : (
        helperText && <p className="mt-1 text-xs text-gray-500">{helperText}</p>
      )}
    </div>
  )
})
