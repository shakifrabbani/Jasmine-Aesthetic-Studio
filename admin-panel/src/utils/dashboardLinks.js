export function dashboardHref(path, filters = {}) {
  const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value !== '' && value != null))
  return query.size ? `${path}?${query}` : path
}

// Dashboard dates follow the salon timezone, including near midnight on another device.
export function dashboardDates(period, now = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now).map(({ type, value }) => [type, value]))
  const { year, month, day } = parts
  const today = `${year}-${month}-${day}`
  if (period === 'today') return { date_from: today, date_to: today }
  if (period === 'month') return { date_from: `${year}-${month}-01`, date_to: `${year}-${month}-${new Date(Date.UTC(Number(year), Number(month), 0)).getUTCDate()}` }
  if (period === 'year') return { date_from: `${year}-01-01`, date_to: `${year}-12-31` }
  return {}
}
