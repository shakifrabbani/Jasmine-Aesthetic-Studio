import { useEffect, useLayoutEffect, useRef } from 'react'

const EVENTS = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'wheel']

/** Calls `onIdle` after `ms` without any pointer/keyboard activity (0 = off). */
export function useIdle(ms, onIdle, enabled = true) {
  const callback = useRef(onIdle)
  // The latest callback, kept after each render commits (never during one).
  useLayoutEffect(() => {
    callback.current = onIdle
  })

  useEffect(() => {
    if (!enabled || !ms) return undefined
    let timer = setTimeout(() => callback.current(), ms)
    const reset = () => {
      clearTimeout(timer)
      timer = setTimeout(() => callback.current(), ms)
    }
    EVENTS.forEach((event) => window.addEventListener(event, reset, { passive: true }))
    return () => {
      clearTimeout(timer)
      EVENTS.forEach((event) => window.removeEventListener(event, reset))
    }
  }, [ms, enabled])
}
