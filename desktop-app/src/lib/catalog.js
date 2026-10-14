/** The service category that holds bundled deals/packages (DealsPackagesSeeder). */
export const DEALS_CATEGORY = 'Deals & Packages'

/** "Gel Color & Designs" → "gel-color-and-designs": how a service's category is matched to the admin's list. */
export const categorySlug = (name) =>
  String(name ?? '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

/**
 * Groups this branch's services into the tiles the till offers, following
 * the admin panel's Catalogue → Categories: its order, names and pictures.
 * Categories with nothing to sell at this branch are left out. A service
 * whose category isn't in the list (it failed to load, say) still gets a
 * tile, after the rest alphabetically — the till never hides something it
 * can sell. `photo` is the category's picture from the admin, or null.
 *
 * @param {object[]} services
 * @param {{name:string, image_url?:string|null}[]} categories the published categories, in menu order
 */
export function menuCategories(services, categories = []) {
  const known = new Map(categories.map((category, index) => [categorySlug(category.name), { index, category }]))
  const bySlug = new Map()

  for (const service of services) {
    const name = service.category || 'Other'
    const slug = categorySlug(name)
    if (!bySlug.has(slug)) {
      const match = known.get(slug)
      bySlug.set(slug, {
        name: match?.category.name ?? name,
        slug,
        position: match?.index ?? null,
        photo: match?.category.image_url ?? null,
        services: [],
      })
    }
    bySlug.get(slug).services.push(service)
  }

  return Array.from(bySlug.values()).sort((a, b) => {
    if (a.position != null && b.position != null) return a.position - b.position
    if (a.position != null) return -1
    if (b.position != null) return 1
    return a.name.localeCompare(b.name)
  })
}

/** The cheapest price in a category — the "from" on its tile. */
export const startingPrice = (services) => services.reduce((lowest, service) => Math.min(lowest, Number(service.effective_price ?? service.price ?? 0)), Infinity)
