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

/**
 * The most times one service or deal may be on a bill line. Each unit is a
 * separate piece of work (its own appointment and bill line on the server),
 * so a number past this is a slip of the finger, not a sale.
 */
export const MAX_SERVICE_QUANTITY = 20

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100

/**
 * A bill line is a service or deal (at its price) or a product (at the
 * branch's price, off its shelf), and either can be on the bill several times:
 * a line carries its `quantity` (a line saved before quantities existed has
 * none, which is one). A product line has `productUuid`; everything else is a
 * service line, and each unit of it is its own appointment on the server.
 */
export const isProductLine = (line) => Boolean(line?.productUuid)
export const serviceLines = (lines) => lines.filter((line) => !isProductLine(line))
export const productLines = (lines) => lines.filter(isProductLine)

/** The whole units a quantity field holds, kept inside 1…max (anything unreadable is 1). */
export function clampQuantity(value, max = MAX_QUANTITY) {
  const units = Math.floor(Number(value))
  if (!Number.isFinite(units) || units < 1) return 1
  return Math.min(max, units)
}

/** The most units this kind of line may carry. */
export const maxQuantityOf = (line) => (isProductLine(line) ? MAX_QUANTITY : MAX_SERVICE_QUANTITY)

/** How many of a line are on the bill (1 for a line saved without a quantity). */
export const lineQuantity = (line) => clampQuantity(line?.quantity, maxQuantityOf(line))

/** What a line adds to the bill: its price × how many. */
export const lineAmount = (line) => round2((Number(line.unitPrice) || 0) * lineQuantity(line))

/** The bill's total before any coupon. */
export const billSubtotal = (lines) => round2(lines.reduce((sum, line) => sum + lineAmount(line), 0))

/** How many of each menu item are on the bill: service uuid → units. */
export function serviceCounts(lines) {
  const counts = new Map()
  for (const line of serviceLines(lines)) if (line.serviceUuid) counts.set(line.serviceUuid, (counts.get(line.serviceUuid) ?? 0) + lineQuantity(line))
  return counts
}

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
    // A line saved before quantities existed has none: that is one.
    const quantity = line.quantity === undefined ? 1 : Number(line.quantity)
    const max = maxQuantityOf(line)
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > max) {
      problems.lines = `${line.label}: enter a quantity from 1 to ${max}.`
      break
    }
    if (isProductLine(line)) {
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
  // A service on the bill N times goes to the server N times: each is its own
  // piece of work (an appointment for the staff member, a line on the bill).
  const services = serviceLines(lines).flatMap((line) => Array.from({ length: lineQuantity(line) }, () => line))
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
