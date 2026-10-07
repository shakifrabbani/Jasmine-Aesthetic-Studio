/**
 * Merge conditional class names without pulling in clsx/tailwind-merge.
 * Accepts strings, numbers, arrays, and objects ({ 'class-name': condition }).
 */
export function cn(...inputs) {
  const classes = []

  for (const input of inputs) {
    if (!input) continue

    if (typeof input === 'string' || typeof input === 'number') {
      classes.push(input)
      continue
    }

    if (Array.isArray(input)) {
      const nested = cn(...input)
      if (nested) classes.push(nested)
      continue
    }

    if (typeof input === 'object') {
      for (const key in input) {
        if (input[key]) classes.push(key)
      }
    }
  }

  return classes.join(' ')
}
