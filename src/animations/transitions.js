/**
 * Shared Framer Motion transition presets — mirrors the easing/duration
 * tokens in src/styles/globals.css so CSS and JS motion never drift apart.
 */
export const EASE_STANDARD = [0.4, 0, 0.2, 1]

export const transitions = {
  fast: { duration: 0.15, ease: EASE_STANDARD },
  base: { duration: 0.22, ease: EASE_STANDARD },
  slow: { duration: 0.36, ease: EASE_STANDARD },
}
