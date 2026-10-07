import { forwardRef } from 'react'
import { cn } from '@/utils/cn'

/**
 * Design-system text input. Forwards its ref so it can be passed directly
 * to react-hook-form's `register()`.
 *
 * @example
 * const { register, formState: { errors } } = useForm()
 * <Input label="Email" error={errors.email?.message} {...register('email')} />
 */
export const Input = forwardRef(function Input({ label, error, className, id, ...props }, ref) {
  return (
    <div className="flex flex-col gap-2">
      {label && (
        <label htmlFor={id} className="text-sm font-medium text-black">
          {label}
        </label>
      )}
      <input
        ref={ref}
        id={id}
        className={cn(
          'focus:border-primary focus:ring-primary/15 w-full rounded-lg border border-neutral-200 bg-white px-4 py-3 text-black placeholder:text-neutral-400 focus:ring-3 focus:outline-none',
          error && 'border-red-500 focus:border-red-500 focus:ring-red-500/15',
          className,
        )}
        {...props}
      />
      {error && <p className="text-sm text-red-500">{error}</p>}
    </div>
  )
})
