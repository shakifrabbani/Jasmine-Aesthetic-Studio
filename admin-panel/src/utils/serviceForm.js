const text = (value) => (value === null || value === undefined ? '' : String(value))

/**
 * The edit form's starting values for a service or deal. Every field is a
 * string (see ServiceFormDrawer's schema), so an unset optional one must
 * come out as '' — never the text "null", which fails validation behind a
 * field that looks empty.
 *
 * Prices are always the salon menu's own (`base_*`): listed for a branch,
 * `price` is what that branch charges, and saving the form must not write a
 * branch's price back as the item's price.
 */
export function valuesFromService(service) {
  const hasBase = service.base_price !== null && service.base_price !== undefined

  return {
    name: service.name,
    slug: text(service.slug),
    category: text(service.category),
    gender: text(service.gender),
    description: text(service.description),
    price: text(hasBase ? service.base_price : service.price),
    discount_price: text(hasBase ? service.base_discount_price : service.discount_price),
    duration_minutes: text(service.duration_minutes),
    is_featured: Boolean(service.is_featured),
    display_order: text(service.display_order),
    status: service.status,
    meta_title: text(service.meta_title),
    meta_description: text(service.meta_description),
  }
}
