import { forwardRef, useId } from 'react'
import { Check } from 'lucide-react'
import { cn } from '@/utils/cn'

/**
 * Custom-styled checkbox. Renders a real <input type="checkbox"> (kept
 * visually hidden but focusable/clickable) so native semantics, keyboard
 * support, and react-hook-form's `register()` all work unmodified.
 */
export const Checkbox = forwardRef(function Checkbox(
  { label, error, className, id, ...props },
  ref,
) {
  const generatedId = useId()
  const inputId = id ?? generatedId

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={inputId} className="inline-flex cursor-pointer items-center gap-3">
        <span className="relative inline-flex">
          <input
            ref={ref}
            id={inputId}
            type="checkbox"
            className={cn(
              'peer checked:border-primary checked:bg-primary focus-visible:outline-primary h-5 w-5 cursor-pointer appearance-none rounded-md border border-neutral-300 bg-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2',
              className,
            )}
            {...props}
          />
          <Check
            size={14}
            strokeWidth={3}
            className="pointer-events-none absolute inset-0 m-auto text-black opacity-0 peer-checked:opacity-100"
          />
        </span>
        {label && <span className="text-sm text-black">{label}</span>}
      </label>
      {error && <p className="text-error text-sm">{error}</p>}
    </div>
  )
})
