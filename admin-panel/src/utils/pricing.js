import { formatCurrency } from '@/utils/format'

/**
 * How a studio service or clinic treatment is priced (backend: App\Support\Pricing).
 * fixed: one price · range: from–to · options: a price per choice (hair length) · on_request: none set.
 */
export const PRICE_TYPES = [
  { value: 'fixed', label: 'Fixed price' },
  { value: 'range', label: 'Price range (from – to)' },
  { value: 'options', label: 'Price per option (e.g. hair length)' },
  { value: 'on_request', label: 'Price on request' },
]

/** One line saying what something costs, e.g. "Rs 6,000 – 9,000" or "From Rs 13,000". */
export function priceLabel(item) {
  const type = item.price_type ?? 'fixed'
  const options = item.price_options ?? []
  if (type === 'on_request') return item.price_note || 'Price on request'
  if (type === 'range' && item.max_price != null) return `${formatCurrency(item.price)} – ${formatCurrency(item.max_price).replace(/^[^\d]+/, '')}`
  if (type === 'options' && options.length > 0) {
    const prices = options.map((o) => Number(o.price))
    const low = Math.min(...prices)
    return Math.max(...prices) === low ? formatCurrency(low) : `From ${formatCurrency(low)}`
  }
  return formatCurrency(item.price)
}

/** The pricing fields of a service or treatment, as a form starts from. */
export function pricingValues(item) {
  return {
    price_type: item?.price_type ?? 'fixed',
    price: item?.price === null || item?.price === undefined ? '' : String(item.base_price ?? item.price),
    max_price: item?.max_price === null || item?.max_price === undefined ? '' : String(item.max_price),
    price_options: (item?.price_options ?? []).map((o) => ({ name: o.name, price: String(o.price) })),
    price_note: item?.price_note ?? '',
    price_to_confirm: Boolean(item?.price_to_confirm),
  }
}

/** What the form sends: the options travel as JSON (a multipart form can't carry a list of objects). */
export function pricingPayload(values) {
  const type = values.price_type ?? 'fixed'
  const options = type === 'options' ? values.price_options.filter((o) => o.name.trim() !== '') : []
  return {
    price_type: type,
    price: type === 'options' || type === 'on_request' ? '' : values.price,
    max_price: type === 'range' ? values.max_price : '',
    price_options: type === 'options' ? JSON.stringify(options.map((o) => ({ name: o.name.trim(), price: Number(o.price) }))) : '',
    price_note: values.price_note,
    price_to_confirm: Boolean(values.price_to_confirm),
  }
}

/** Problems the form can point out before sending; the API checks the same. */
export function pricingErrors(values) {
  const type = values.price_type ?? 'fixed'
  const number = (v) => v !== '' && v !== null && !Number.isNaN(Number(v)) && Number(v) >= 0
  const errors = {}
  if ((type === 'fixed' || type === 'range') && !number(values.price)) errors.price = 'Enter a price'
  if (type === 'range' && (!number(values.max_price) || Number(values.max_price) <= Number(values.price))) errors.max_price = 'Enter a top price above the starting price'
  if (type === 'options') {
    const filled = values.price_options.filter((o) => o.name.trim() !== '')
    if (filled.length === 0) errors.price_options = 'Add at least one option with its price'
    else if (filled.some((o) => !number(o.price))) errors.price_options = 'Every option needs a price'
    else if (new Set(filled.map((o) => o.name.trim().toLowerCase())).size !== filled.length) errors.price_options = 'Two options have the same name'
  }
  return errors
}
