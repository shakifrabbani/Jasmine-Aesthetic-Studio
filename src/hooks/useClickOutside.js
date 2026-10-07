import { useEffect, useRef } from 'react'

/**
 * Calls `onOutsideClick` when a pointerdown happens outside the returned ref.
 * @example
 * const ref = useClickOutside(() => setOpen(false))
 * <div ref={ref}>...</div>
 */
export function useClickOutside(onOutsideClick) {
  const ref = useRef(null)

  useEffect(() => {
    function handlePointerDown(event) {
      if (ref.current && !ref.current.contains(event.target)) {
        onOutsideClick(event)
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [onOutsideClick])

  return ref
}
