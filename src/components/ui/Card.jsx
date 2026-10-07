import { cn } from '@/utils/cn'

const VARIANT_CLASSES = {
  default: 'bg-white shadow-soft',
  dark: 'bg-black text-white',
  outline: 'bg-white border border-neutral-200',
}

/**
 * Design-system Card. Pass `featured` for the highlighted/pricing-plan state.
 * @param {'default'|'dark'|'outline'} variant
 */
export function Card({ variant = 'default', featured = false, className, children, ...props }) {
  return (
    <div
      className={cn(
        'hover:shadow-soft-lg rounded-lg p-6 transition-shadow',
        VARIANT_CLASSES[variant],
        featured && 'border-primary shadow-brand border',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  )
}
