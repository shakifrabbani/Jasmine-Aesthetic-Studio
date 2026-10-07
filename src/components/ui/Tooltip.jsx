import { cn } from '@/utils/cn'

const SIDE_CLASSES = {
  top: 'bottom-full left-1/2 mb-2 -translate-x-1/2',
  bottom: 'top-full left-1/2 mt-2 -translate-x-1/2',
  left: 'right-full top-1/2 mr-2 -translate-y-1/2',
  right: 'left-full top-1/2 ml-2 -translate-y-1/2',
}

/**
 * Pure CSS hover/focus tooltip — no positioning library required since the
 * trigger owns its own relative box. Wrap any single focusable/hoverable
 * element as `children`.
 * @param {'top'|'bottom'|'left'|'right'} side
 */
export function Tooltip({ label, side = 'top', children }) {
  return (
    <span className="group relative inline-flex">
      {children}
      <span
        role="tooltip"
        className={cn(
          'pointer-events-none absolute z-[400] rounded-md bg-black px-2.5 py-1.5 text-xs whitespace-nowrap text-white opacity-0 transition-opacity delay-150 group-focus-within:opacity-100 group-hover:opacity-100',
          SIDE_CLASSES[side],
        )}
      >
        {label}
      </span>
    </span>
  )
}
