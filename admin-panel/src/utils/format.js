const currency = new Intl.NumberFormat('en-PK', {
  style: 'currency',
  currency: 'PKR',
  maximumFractionDigits: 0,
})

const currencyPrecise = new Intl.NumberFormat('en-PK', {
  style: 'currency',
  currency: 'PKR',
  minimumFractionDigits: 2,
})

const number = new Intl.NumberFormat('en-US')

export const formatCurrency = (value) => currency.format(Number(value ?? 0))
export const formatCurrencyPrecise = (value) => currencyPrecise.format(Number(value ?? 0))
export const formatNumber = (value) => number.format(Number(value ?? 0))

export function formatDate(value, options = { day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('en-GB', options)
}

export function formatDateTime(value) {
  if (!value) return '—'
  return new Date(value).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** "3h ago" / "2d ago" — for the activity feed, where exact timestamps are noise. */
export function formatRelative(value) {
  if (!value) return '—'

  const diffMs = Date.now() - new Date(value).getTime()
  const minutes = Math.round(diffMs / 60000)

  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`

  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h ago`

  const days = Math.round(hours / 24)
  if (days < 30) return `${days}d ago`

  return formatDate(value)
}
