import { cn } from '@/utils/cn'

const VARIANT_CLASSES = {
  // Was 'gold' with a hardcoded #8A6D1A; renamed with the brand palette so the
  // variant name doesn't outlive the color it described. Nothing passed
  // variant="gold" explicitly — it's the default, so callers are unaffected.
  brand: 'bg-primary-tint text-primary-text',
  dark: 'bg-black text-white',
  accent: 'bg-accent text-white',
  outline: 'bg-transparent border border-neutral-200 text-neutral-600',
}

/**
 * @param {'brand'|'dark'|'accent'|'outline'} variant
 */
export function Badge({ variant = 'brand', className, children, ...props }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold',
        VARIANT_CLASSES[variant],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  )
}
