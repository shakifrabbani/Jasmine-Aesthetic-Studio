import { X } from 'lucide-react'
import { cn } from '@/utils/cn'

const VARIANT_CLASSES = {
  outline: 'border border-neutral-200 bg-white py-1 pr-2 pl-3 text-sm',
  filled: 'border border-transparent bg-neutral-100 px-3 py-1 text-xs',
}

/**
 * Static or removable chip. `outline` (default) suits active filters/
 * selections with an optional `onRemove`; `filled` suits plain informational
 * labels (e.g. a specialty list) that are never interactive.
 * @param {'outline'|'filled'} [variant]
 */
export function Tag({ children, onRemove, variant = 'outline', className, ...props }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full text-black',
        VARIANT_CLASSES[variant],
        className,
      )}
      {...props}
    >
      {children}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${typeof children === 'string' ? children : 'tag'}`}
          className="rounded-full p-0.5 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-black"
        >
          <X size={12} />
        </button>
      )}
    </span>
  )
}
