/**
 * The rules a bill must meet before the till sends it — the same rules the
 * server enforces (it has the final word; these just catch mistakes before a
 * round trip and keep what the cashier typed when something is missing).
 */

/** Mirrors the server's pos.phone defaults (backend config/pos.php). */
export const PHONE_RULES = { countryCode: '92', trunkPrefix: '0', minDigits: 10, maxDigits: 15 }

/** The largest amount a bill line can hold (the server's MAX_AMOUNT). */
export const MAX_AMOUNT = 99999999.99

/** The most units of one product a bill line may carry (the server's PosCheckoutRequest::MAX_QUANTITY). */
export const MAX_QUANTITY = 999

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100

/**
 * A bill line is a service or deal (one appointment, at its price) or a
 * product (a quantity, at the branch's price, off its shelf). Product lines
 * carry `productUuid` and `quantity`; everything else is a service line.
 */
export const isProductLine = (line) => Boolean(line?.productUuid)
export const serviceLines = (lines) => lines.filter((line) => !isProductLine(line))
export const productLines = (lines) => lines.filter(isProductLine)

/** The whole units a quantity field holds, kept inside 1…MAX_QUANTITY (anything unreadable is 1). */
export function clampQuantity(value) {
  const units = Math.floor(Number(value))
  if (!Number.isFinite(units) || units < 1) return 1
  return Math.min(MAX_QUANTITY, units)
}

/** What a line adds to the bill: a service its price; a product its price × quantity. */
export const lineAmount = (line) => round2((Number(line.unitPrice) || 0) * (isProductLine(line) ? clampQuantity(line.quantity) : 1))

/** The bill's total before any coupon. */
export const billSubtotal = (lines) => round2(lines.reduce((sum, line) => sum + lineAmount(line), 0))

/** The part of the bill a coupon can discount: its services and deals — never its products. */
export const servicesSubtotal = (lines) => billSubtotal(serviceLines(lines))

/**
 * Why a product line can't be sold in this quantity from the shelf, or null.
 * `stock` is what is left (null = stock isn't counted). Checked only online:
 * offline the till sells from its saved copy, and the server records a
 * shortfall for an admin instead of refusing a sale the client already paid.
 */
export function stockProblem(line, stock) {
  if (!isProductLine(line) || stock === null || stock === undefined) return null
  const quantity = clampQuantity(line.quantity)
  if (stock <= 0) return `${line.label} is out of stock.`
  if (quantity > stock) return `Only ${stock} of ${line.label} in stock.`
  return null
}

/** "+92 300 1234567" → "03001234567": the digits that identify a client (App\Support\Phone::normalize). */
export function normalizePhone(phone, rules = PHONE_RULES) {
  let digits = String(phone ?? '').replace(/\D+/g, '')
  if (!digits) return ''
  if (rules.countryCode && digits.startsWith(`00${rules.countryCode}`)) digits = digits.slice(2)
  if (rules.countryCode && digits.startsWith(rules.countryCode) && !digits.startsWith(rules.trunkPrefix)) {
    digits = rules.trunkPrefix + digits.slice(rules.countryCode.length)
  }
  return digits
}

/** Why `phone` can't be a client's number, or null when it can (App\Support\Phone::problem). */
export function phoneProblem(phone, rules = PHONE_RULES) {
  const raw = String(phone ?? '').trim()
  if (!raw) return "Enter the client's phone number."
  if (!/^\+?[\d\s\-().]+$/.test(raw)) return 'Enter a phone number using digits only (spaces, dashes and a leading + are fine).'
  const digits = normalizePhone(raw, rules)
  if (digits.length < rules.minDigits || digits.length > rules.maxDigits) return `A phone number has ${rules.minDigits} to ${rules.maxDigits} digits.`
  if (new Set(digits).size === 1) return "Enter the client's real phone number."
  return null
}

/** Why a price typed for an open-price line can't be charged, or null. */
export function priceProblem(value) {
  if (value === '' || value === null || value === undefined) return 'Enter a price.'
  const price = Number(value)
  if (!Number.isFinite(price)) return 'Enter a price in numbers.'
  if (price <= 0) return 'A price must be more than zero.'
  if (price > MAX_AMOUNT) return 'That price is too large.'
  return null
}

/**
 * Everything missing or wrong on the bill, keyed by field — empty when it
 * can be charged. Name, phone and Served by are required on every bill.
 */
export function saleProblems({ customer, staffUuid, staffUuids = null, lines = [], offline = false, stockOf = null }) {
  const problems = {}
  if (!String(customer?.name ?? '').trim()) problems.name = "Enter the client's name."
  const phone = phoneProblem(customer?.phone)
  if (phone) problems.phone = phone
  if (!staffUuid) problems.staff = 'Choose who served the client.'
  else if (staffUuids && !staffUuids.includes(staffUuid)) problems.staff = 'Choose who served the client from the team list.'
  if (lines.length === 0) problems.lines = 'Add at least one service, deal or product.'
  for (const line of lines) {
    if (isProductLine(line)) {
      const quantity = Number(line.quantity)
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
        problems.lines = `${line.label}: enter a quantity from 1 to ${MAX_QUANTITY}.`
        break
      }
      const shortage = offline || !stockOf ? null : stockProblem(line, stockOf(line))
      if (shortage) {
        problems.lines = shortage
        break
      }
      continue
    }
    if (line.priceEditable) {
      const problem = priceProblem(line.unitPrice)
      if (problem) {
        problems.lines = `${line.label}: ${problem}`
        break
      }
    }
  }
  return problems
}

/**
 * The POST /pos/checkout body (without the payment) for a cart. Only an
 * open-price line ever sends a price of its own. A bill is discounted only
 * by a coupon an admin created — the till has no discount of its own — and
 * a coupon works on the bill's services, not its products.
 */
export function checkoutSale({ lines, customer, staffUuid, notes = '', couponCode = null }) {
  const services = serviceLines(lines)
  const products = productLines(lines)
  const priced = services.map((line) => (line.priceEditable && Number(line.unitPrice) !== line.catalogPrice ? Number(line.unitPrice) : null))

  return {
    name: String(customer.name ?? '').trim(),
    phone: String(customer.phone ?? '').trim(),
    email: String(customer.email ?? '').trim() || undefined,
    staff_uuid: staffUuid,
    notes: notes.trim() || undefined,
    service_uuids: services.map((line) => line.serviceUuid),
    service_prices: priced.some((price) => price !== null) ? priced : undefined,
    // Products: how many, and the price the till showed (the server charges the
    // branch's price and refuses the sale if it has changed since).
    products: products.length > 0 ? products.map((line) => ({ uuid: line.productUuid, quantity: clampQuantity(line.quantity), unit_price: Number(line.catalogPrice) })) : undefined,
    coupon_code: couponCode || undefined,
  }
}

/**
 * The bill a coupon quote was worked out for — its items, their prices and
 * the client (per-client limits). A quote stands only while the bill still
 * has this key; any change means the coupon must be checked again.
 */
export function couponBillKey(sale) {
  return JSON.stringify([sale.service_uuids ?? [], sale.service_prices ?? null, sale.phone ?? ''])
}

/** A coupon quote for a bill other than `billKey` (or none) is out of date. */
export const isCurrentQuote = (coupon, billKey) => Boolean(coupon) && coupon.billKey === billKey
