import { forwardRef, useId } from 'react'
import { cn } from '@/utils/cn'

export const Textarea = forwardRef(function Textarea(
  { label, error, helperText, rows = 4, className, id, ...props },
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
      <textarea
        ref={ref}
        id={inputId}
        rows={rows}
        className={cn(
          'w-full resize-y rounded-lg border bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400',
          'focus:outline-none focus:ring-2 focus:ring-primary/30',
          error ? 'border-red-400 focus:border-red-500' : 'border-gray-300 focus:border-primary',
          'disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-400',
          className,
        )}
        aria-invalid={Boolean(error)}
        {...props}
      />
      {error ? (
        <p className="mt-1 text-xs text-red-600">{error}</p>
      ) : (
        helperText && <p className="mt-1 text-xs text-gray-500">{helperText}</p>
      )}
    </div>
  )
})
