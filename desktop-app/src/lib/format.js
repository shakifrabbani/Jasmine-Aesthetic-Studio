/**
 * Money in the salon's configured currency (POS session → settings.currency,
 * an ISO code like "PKR"). Falls back to a plain "{code} {amount}" if the
 * code isn't one Intl knows — a bad admin-entered code must never crash a sale.
 */
export function formatMoney(amount, currency = 'PKR') {
  const value = Number(amount ?? 0)
  try {
    return new Intl.NumberFormat('en-PK', { style: 'currency', currency, maximumFractionDigits: 0 }).format(value)
  } catch {
    return `${currency} ${Math.round(value).toLocaleString()}`
  }
}

/**
 * A phone number grouped for reading on a bill: "03014965717" → "0301 4965717",
 * "923014965717" → "+92 301 4965717". Anything else is shown as entered.
 */
export function formatPhone(phone) {
  const raw = String(phone ?? '').trim()
  const digits = raw.replace(/\D/g, '')
  if (/^0\d{10}$/.test(digits)) return `${digits.slice(0, 4)} ${digits.slice(4)}`
  if (/^92\d{10}$/.test(digits)) return `+92 ${digits.slice(2, 5)} ${digits.slice(5)}`
  return raw
}

/** YYYY-MM-DD in the till's local time zone (not UTC — toISOString() is). */
export function localDateIso(date = new Date()) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function shiftDate(isoDate, days) {
  const [y, m, d] = isoDate.split('-').map(Number)
  return localDateIso(new Date(y, m - 1, d + days))
}

export function formatDayLabel(isoDate) {
  const today = localDateIso()
  if (isoDate === today) return 'Today'
  if (isoDate === shiftDate(today, -1)) return 'Yesterday'
  if (isoDate === shiftDate(today, 1)) return 'Tomorrow'
  const [y, m, d] = isoDate.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
}

export function formatTime(value) {
  if (!value) return '—'
  return new Date(value).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true })
}

export function formatDateTime(value) {
  if (!value) return '—'
  return new Date(value).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true })
}

/** "2026-10-06" + "14:30" (till-local) → an ISO instant the API interprets correctly. */
export function localDateTimeToIso(isoDate, time) {
  const [y, m, d] = isoDate.split('-').map(Number)
  const [hh, mm] = time.split(':').map(Number)
  return new Date(y, m - 1, d, hh, mm, 0).toISOString()
}

export function initials(name = '') {
  return name
    .split(' ')
    .map((part) => part.replace(/[^\p{L}]/gu, ''))
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}
