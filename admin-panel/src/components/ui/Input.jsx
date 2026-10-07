import { forwardRef, useId } from 'react'
import { cn } from '@/utils/cn'

export const Input = forwardRef(function Input(
  { label, error, helperText, leadingIcon: LeadingIcon, trailingIcon: TrailingIcon, className, id, ...props },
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
        {LeadingIcon && (
          <LeadingIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        )}
        <input
          ref={ref}
          id={inputId}
          className={cn(
            'h-10 w-full rounded-lg border bg-white px-3 text-sm text-gray-900 placeholder:text-gray-400',
            'focus:outline-none focus:ring-2 focus:ring-primary/30',
            error ? 'border-red-400 focus:border-red-500' : 'border-gray-300 focus:border-primary',
            LeadingIcon && 'pl-9',
            TrailingIcon && 'pr-9',
            'disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-400',
            className,
          )}
          aria-invalid={Boolean(error)}
          {...props}
        />
        {TrailingIcon && (
          <TrailingIcon size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" />
        )}
      </div>
      {error ? (
        <p className="mt-1 text-xs text-red-600">{error}</p>
      ) : (
        helperText && <p className="mt-1 text-xs text-gray-500">{helperText}</p>
      )}
    </div>
  )
})
