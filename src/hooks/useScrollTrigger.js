import { useSyncExternalStore } from 'react'

function subscribe(callback) {
  window.addEventListener('scroll', callback, { passive: true })
  return () => window.removeEventListener('scroll', callback)
}

/**
 * True once the page has scrolled past `offset` pixels — drives the
 * transparent-over-hero → solid-on-scroll Navbar behavior.
 * Built on useSyncExternalStore (window.scrollY is an external browser API)
 * rather than an effect+setState, for the same reason as useMediaQuery.
 */
export function useScrollTrigger(offset = 24) {
  return useSyncExternalStore(
    subscribe,
    () => window.scrollY > offset,
    () => false,
  )
}
