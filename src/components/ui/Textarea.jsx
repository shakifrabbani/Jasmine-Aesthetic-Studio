import { forwardRef } from 'react'
import { cn } from '@/utils/cn'

/**
 * Forwards its ref so it can be passed directly to react-hook-form's `register()`.
 */
export const Textarea = forwardRef(function Textarea(
  { label, error, className, id, rows = 4, ...props },
  ref,
) {
  return (
    <div className="flex flex-col gap-2">
      {label && (
        <label htmlFor={id} className="text-sm font-medium text-black">
          {label}
        </label>
      )}
      <textarea
        ref={ref}
        id={id}
        rows={rows}
        className={cn(
          'focus:border-primary focus:ring-primary/15 w-full resize-y rounded-lg border border-neutral-200 bg-white px-4 py-3 text-black placeholder:text-neutral-400 focus:ring-3 focus:outline-none',
          error && 'border-error focus:border-error focus:ring-error/15',
          className,
        )}
        {...props}
      />
      {error && <p className="text-error text-sm">{error}</p>}
    </div>
  )
})
