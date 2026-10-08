/** Minutes a till sits untouched before its screensaver comes on (Till settings can change it per till). */
export const DEFAULT_SCREENSAVER_MINUTES = 15

export const SCREENSAVER_OPTIONS = [
  { minutes: 5, label: 'After 5 minutes idle' },
  { minutes: 10, label: 'After 10 minutes idle' },
  { minutes: 15, label: 'After 15 minutes idle (default)' },
  { minutes: 30, label: 'After 30 minutes idle' },
  { minutes: 60, label: 'After 1 hour idle' },
  { minutes: 0, label: 'Never' },
]
