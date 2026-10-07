const DAY_KEYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']

function formatTime12h(value) {
  const [hoursStr, minutesStr = '00'] = String(value).split(':')
  const hours = Number(hoursStr)
  if (Number.isNaN(hours)) return value
  const period = hours >= 12 ? 'PM' : 'AM'
  const twelveHour = hours % 12 === 0 ? 12 : hours % 12
  return `${twelveHour}:${minutesStr} ${period}`
}

/**
 * "Open today: 9:00 AM – 8:00 PM" (or "Closed today") from
 * WebsiteSetting.business_hours — a per-day object keyed by lowercase day
 * name, each `{ open, close, closed }`. Returns null if there's no data for
 * today yet (still loading, or the admin hasn't set hours).
 */
export function getTodayHoursLabel(businessHours) {
  if (!businessHours) return null

  const today = businessHours[DAY_KEYS[new Date().getDay()]]
  if (!today) return null

  if (today.closed) return 'Closed today'

  return `Open today: ${formatTime12h(today.open)} – ${formatTime12h(today.close)}`
}
