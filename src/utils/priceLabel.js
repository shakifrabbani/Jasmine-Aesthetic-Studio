import { formatCurrency } from '@/utils/currency'

/**
 * What a service or treatment costs, as one line (backend: App\Support\Pricing):
 * fixed "Rs 2,500" · range "Rs 6,000 – 9,000" · options "From Rs 13,000" ·
 * on request: its note, e.g. "Price varies by size".
 * `amount` is the price to show for a fixed price (a studio sale price, say).
 * Returns null when there is no price to show (the clinic may hide its prices).
 * @param {{price_type?:string, price:number|string|null, max_price?:number|string|null, price_options?:{name:string, price:number|string}[], price_note?:string|null}} item
 */
export function priceLabel(item, currency = 'PKR', amount = item.price) {
  const type = item.price_type ?? 'fixed'
  const money = (value) => formatCurrency(Number(value), currency)
  if (type === 'on_request') return item.price_note || 'Price on request'
  if (item.price === null || item.price === undefined) return null
  if (type === 'range' && item.max_price != null) return `${money(item.price)} – ${money(item.max_price).replace(/^[^\d]+/, '')}`
  if (type === 'options' && item.price_options?.length) {
    const prices = item.price_options.map((o) => Number(o.price))
    return Math.min(...prices) === Math.max(...prices) ? money(prices[0]) : `From ${money(Math.min(...prices))}`
  }
  return money(amount)
}

/** The options as "Short Hair Rs 13,000", for a line under the price; [] for any other kind of price. */
export function priceOptions(item, currency = 'PKR') {
  if ((item.price_type ?? 'fixed') !== 'options') return []
  return (item.price_options ?? []).filter((o) => o.price !== null && o.price !== undefined).map((o) => ({ name: o.name, price: formatCurrency(Number(o.price), currency) }))
}

/** The note shown with a price ("For 2 sessions"); an on-request price already is its note. */
export const priceNote = (item) => ((item.price_type ?? 'fixed') === 'on_request' ? null : item.price_note || null)
