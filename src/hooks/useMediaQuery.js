import { useSyncExternalStore } from 'react'

function subscribe(query) {
  return (callback) => {
    const mediaQueryList = window.matchMedia(query)
    mediaQueryList.addEventListener('change', callback)
    return () => mediaQueryList.removeEventListener('change', callback)
  }
}

/**
 * Subscribes to a CSS media query and returns whether it currently matches.
 * Built on useSyncExternalStore since matchMedia is an external browser API —
 * this avoids the effect+setState anti-pattern entirely (no cascading renders).
 * @example const isDesktop = useMediaQuery('(min-width: 1024px)')
 */
export function useMediaQuery(query) {
  return useSyncExternalStore(
    subscribe(query),
    () => window.matchMedia(query).matches,
    () => false, // server snapshot (SSR fallback)
  )
}

/**
 * Breakpoints mirrored from src/styles/globals.css @theme so JS and CSS
 * responsive logic never drift apart.
 */
export const BREAKPOINTS = {
  xs: '(min-width: 480px)',
  sm: '(min-width: 640px)',
  md: '(min-width: 768px)',
  lg: '(min-width: 1024px)',
  xl: '(min-width: 1280px)',
  '2xl': '(min-width: 1536px)',
  '3xl': '(min-width: 1600px)',
}
