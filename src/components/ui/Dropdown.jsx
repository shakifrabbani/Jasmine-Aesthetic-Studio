import { forwardRef } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/utils/cn'

/**
 * Styled wrapper around a native <select>. Deliberately not a custom
 * listbox: native <select> already gives correct keyboard nav, screen
 * reader behavior, and mobile OS pickers for free — reinventing that with
 * a div-based combobox is extra risk for no UX gain in a form control.
 *
 * @example
 * <Dropdown label="Service" {...register('service')}>
 *   <option value="haircut">Hair Cut</option>
 * </Dropdown>
 */
export const Dropdown = forwardRef(function Dropdown(
  { label, error, className, id, children, ...props },
  ref,
) {
  return (
    <div className="flex flex-col gap-2">
      {label && (
        <label htmlFor={id} className="text-sm font-medium text-black">
          {label}
        </label>
      )}
      <div className="relative">
        <select
          ref={ref}
          id={id}
          className={cn(
            'focus:border-primary focus:ring-primary/15 w-full appearance-none rounded-lg border border-neutral-200 bg-white px-4 py-3 pr-10 text-black focus:ring-3 focus:outline-none',
            error && 'border-error focus:border-error focus:ring-error/15',
            className,
          )}
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          size={16}
          className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-neutral-400"
        />
      </div>
      {error && <p className="text-error text-sm">{error}</p>}
    </div>
  )
})
