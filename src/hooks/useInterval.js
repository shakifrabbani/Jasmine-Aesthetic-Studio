import { useEffect, useRef } from 'react'

/**
 * setInterval as a hook (the well-known Dan Abramov pattern) — always
 * calls the latest `callback` without resetting the timer on every render.
 * Pass `delay: null` to pause. Used by the Hero carousel's autoplay.
 */
export function useInterval(callback, delay) {
  const savedCallback = useRef(callback)

  useEffect(() => {
    savedCallback.current = callback
  }, [callback])

  useEffect(() => {
    if (delay === null) return undefined
    const id = setInterval(() => savedCallback.current(), delay)
    return () => clearInterval(id)
  }, [delay])
}
