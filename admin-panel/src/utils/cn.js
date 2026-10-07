/** Joins class names, dropping falsy values — no Tailwind-conflict resolution, callers keep variant classes mutually exclusive. */
export function cn(...classes) {
  return classes.filter(Boolean).join(' ')
}
