import { forwardRef, useId } from 'react'
import { cn } from '@/utils/cn'

/**
 * Custom-styled radio button. Multiple <Radio> sharing the same `name` prop
 * (and registered under the same react-hook-form field) form a group —
 * there is no separate RadioGroup wrapper needed for native form semantics.
 */
export const Radio = forwardRef(function Radio({ label, className, id, ...props }, ref) {
  const generatedId = useId()
  const inputId = id ?? generatedId

  return (
    <label htmlFor={inputId} className="inline-flex cursor-pointer items-center gap-3">
      <span className="relative inline-flex h-5 w-5 shrink-0">
        <input
          ref={ref}
          id={inputId}
          type="radio"
          className={cn(
            'peer checked:border-primary focus-visible:outline-primary h-5 w-5 cursor-pointer appearance-none rounded-full border border-neutral-300 bg-white transition-colors checked:border-[6px] focus-visible:outline-2 focus-visible:outline-offset-2',
            className,
          )}
          {...props}
        />
      </span>
      {label && <span className="text-sm text-black">{label}</span>}
    </label>
  )
})
