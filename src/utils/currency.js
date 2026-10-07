/**
 * Formats an amount using the salon's configured currency (WebsiteSetting's
 * `currency`, an ISO 4217 code such as "AED" or "USD"). Falls back to a
 * plain "{code} {amount}" string if the code isn't one `Intl.NumberFormat`
 * recognizes — a malformed admin-entered code must never crash the render.
 */
export function formatCurrency(amount, currencyCode = 'USD') {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: currencyCode,
      maximumFractionDigits: 0,
    }).format(amount)
  } catch {
    return `${currencyCode} ${amount}`
  }
}
