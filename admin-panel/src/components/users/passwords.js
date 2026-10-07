import { z } from 'zod'

/** Mirrors the API's Password::min(8)->mixedCase()->numbers() rule. */
export const strongPassword = z
  .string()
  .min(8, 'At least 8 characters')
  .regex(/[a-z]/, 'Add a lowercase letter')
  .regex(/[A-Z]/, 'Add an uppercase letter')
  .regex(/[0-9]/, 'Add a number')

/**
 * A readable-but-strong password for handing a new POS login to a branch
 * (no look-alike characters like 0/O or 1/l). Uses the Web Crypto RNG.
 */
export function generatePassword(length = 12) {
  const lower = 'abcdefghijkmnpqrstuvwxyz'
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
  const digits = '23456789'
  const all = lower + upper + digits
  const pick = (set) => set[crypto.getRandomValues(new Uint32Array(1))[0] % set.length]

  const chars = [pick(lower), pick(upper), pick(digits)]
  while (chars.length < length) chars.push(pick(all))

  // Shuffle so the guaranteed classes aren't always at the front.
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1)
    ;[chars[i], chars[j]] = [chars[j], chars[i]]
  }

  return chars.join('')
}
