import { priceLabel, priceNote, priceOptions } from '@/utils/priceLabel'

/**
 * Groups a flat, backend service list into `{id, label, services}` category
 * buckets (categories alphabetized) — the shape both the public price-guide
 * page (`ServiceGrid`) and the booking form's `ServiceChecklist` render.
 * Each service entry keeps its real `uuid` and numeric `priceValue` alongside
 * the display-ready `price` string, so a selection-driven consumer (the
 * checklist) has what it needs without a second pass over the same data.
 * @param {object[]} services raw items from usePublicServices
 * @param {string} [currency] ISO 4217 code, e.g. "PKR"
 * @param {string[]} [categoryOrder] category names in the salon's menu order (Catalogue → Categories);
 *   categories not in it follow alphabetically. Without it, everything is alphabetical.
 */
export function groupServicesByCategory(services, currency, categoryOrder = []) {
  const byCategory = new Map()

  for (const service of services) {
    const key = service.category || 'Other'
    if (!byCategory.has(key)) byCategory.set(key, [])
    byCategory.get(key).push({
      uuid: service.uuid,
      name: service.name,
      description: service.description || '',
      // "Rs 2,500", "Rs 6,000 – 9,000", "From Rs 13,000" or the note of a price on request.
      price: priceLabel(service, currency, service.effective_price),
      options: priceOptions(service, currency),
      note: priceNote(service),
      priceValue: service.effective_price,
      durationMinutes: service.duration_minutes,
      // The picture uploaded for it in the admin panel, if any.
      imageUrl: service.image_url ?? null,
    })
  }

  const position = new Map(categoryOrder.map((name, index) => [name.trim().toLowerCase(), index]))
  const rank = (label) => position.get(label.trim().toLowerCase()) ?? Number.MAX_SAFE_INTEGER

  return Array.from(byCategory.entries())
    .sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
    .map(([label, services]) => ({ id: label, label, services }))
}

/**
 * Every published category is on the menu, even one with no services yet —
 * the owner added it, so the site lists it (the page says "coming soon")
 * rather than silently skipping it until its first service exists.
 * @param {{id:string,label:string,services:object[]}[]} groups output of groupServicesByCategory
 * @param {{name:string}[]} menuCategories the salon's published categories, in menu order
 * @param {string[]} [skip] names that have a page of their own (e.g. the deals heading)
 */
export function withEmptyCategories(groups, menuCategories = [], skip = []) {
  const norm = (name) => name.trim().toLowerCase()
  const have = new Set(groups.map((group) => norm(group.label)))
  const skipped = new Set(skip.map(norm))

  const empties = menuCategories
    .filter((category) => !have.has(norm(category.name)) && !skipped.has(norm(category.name)))
    .map((category) => ({ id: category.name, label: category.name, services: [] }))
  // Each category's description, written in the admin panel.
  const described = new Map(menuCategories.map((category) => [norm(category.name), category.description || '']))

  const position = new Map(menuCategories.map((category, index) => [norm(category.name), index]))
  const rank = (label) => position.get(norm(label)) ?? Number.MAX_SAFE_INTEGER

  return [...groups, ...empties]
    .map((group) => ({ ...group, description: described.get(norm(group.label)) ?? '' }))
    .sort((a, b) => rank(a.label) - rank(b.label) || a.label.localeCompare(b.label))
}
