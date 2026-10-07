import { forwardRef, useId } from 'react'
import { cn } from '@/utils/cn'

export const Radio = forwardRef(function Radio({ label, className, id, ...props }, ref) {
  const generatedId = useId()
  const inputId = id ?? generatedId

  return (
    <label htmlFor={inputId} className="inline-flex select-none items-center gap-2">
      <input
        ref={ref}
        id={inputId}
        type="radio"
        className={cn(
          'h-4 w-4 border-gray-300 text-primary focus:ring-2 focus:ring-primary/30',
          className,
        )}
        {...props}
      />
      {label && <span className="text-sm text-gray-700">{label}</span>}
    </label>
  )
})
