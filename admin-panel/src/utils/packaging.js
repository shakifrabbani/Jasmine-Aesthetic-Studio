/** A medicine's packs as the form edits them (strings while typing). */
export const packagingValue = (record) =>
  (record?.units ?? []).map((u) => ({
    uuid: u.uuid,
    name: u.name,
    base_quantity: String(u.base_quantity),
    price: u.price ?? '',
    cost_price: u.cost_price ?? '',
    is_purchase_unit: Boolean(u.is_purchase_unit),
  }))

/** …and as the API takes them. */
export const packagingPayload = (rows) =>
  rows
    .filter((r) => r.name.trim() || r.base_quantity)
    .map((r) => ({
      uuid: r.uuid ?? null,
      name: r.name.trim(),
      base_quantity: Number(r.base_quantity) || 0,
      price: r.price === '' ? null : Number(r.price),
      cost_price: r.cost_price === '' ? null : Number(r.cost_price),
      is_purchase_unit: Boolean(r.is_purchase_unit),
    }))

/** A pack's price for one base unit, e.g. a strip of 10 at Rs 60 → 6. */
export const perBase = (price, baseQuantity) => (price === '' || price == null || !Number(baseQuantity) ? null : Number(price) / Number(baseQuantity))

/** What a row needs fixing, if anything (shown under it as the user types). */
export function packProblem(row, { mrp, baseUnit }) {
  const size = Number(row.base_quantity)
  if (!row.name.trim()) return 'Name the pack (e.g. Strip, Box).'
  if (!Number.isInteger(size) || size < 2) return `How many ${baseUnit}s are in one ${row.name}? (2 or more)`
  if (row.price !== '' && Number(row.price) < 0) return 'A price can’t be negative.'
  if (row.price !== '' && mrp !== '' && mrp != null && Number(row.price) > Number(mrp) * size) return `Above the MRP for ${size} ${baseUnit}s (Rs ${Number(mrp) * size}).`
  return null
}

/** Warnings that don't stop saving: selling below cost. */
export function packWarning(row, { baseCost }) {
  const each = perBase(row.price, row.base_quantity)
  const cost = row.cost_price !== '' ? perBase(row.cost_price, row.base_quantity) : baseCost !== '' && baseCost != null ? Number(baseCost) : null
  if (each != null && cost != null && each < cost) return 'Sold below its cost.'
  return null
}
