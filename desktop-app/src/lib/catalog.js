/** The service category that holds bundled deals/packages (DealsPackagesSeeder). */
export const DEALS_CATEGORY = 'Deals & Packages'

/**
 * The salon's menu categories in the client's own order — the order the till
 * shows them in. A category's place here is also its photo number:
 * `src/assets/categories/CAT1.jpg` is the first, `CAT2.jpg` the second…
 * Renaming a category in the admin panel needs the same rename here, or it
 * drops to the end of the list as an unnumbered category.
 */
export const MENU_CATEGORIES = [
  'Nail Extensions',
  'Gel Color & Designs',
  'Add-Ons',
  'Eyelash Extensions',
  'Hair Services',
  'Tattoos',
  'Microblading',
  'Pedicure Manicure',
  'Facials',
  'Massage',
]

/** "Gel Color & Designs" → "gel-color-and-designs": how category names are compared, and an unnumbered category's photo name. */
export const categorySlug = (name) =>
  String(name ?? '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

const MENU_ORDER = new Map(MENU_CATEGORIES.map((name, index) => [categorySlug(name), index]))

/**
 * Groups a flat service list into the categories the till offers: the salon's
 * own ten first, in menu order, then any other category on this branch's menu
 * (a branch-only one, say) alphabetically. Categories with nothing to sell at
 * this branch are left out. `photo` is the file name (without extension) its
 * picture is looked up by.
 */
export function menuCategories(services) {
  const bySlug = new Map()
  for (const service of services) {
    const name = service.category || 'Other'
    const slug = categorySlug(name)
    if (!bySlug.has(slug)) {
      const position = MENU_ORDER.get(slug)
      bySlug.set(slug, { name, slug, position: position ?? null, photo: position != null ? `cat${position + 1}` : slug, services: [] })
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
