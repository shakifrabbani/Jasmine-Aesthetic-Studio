/** The service category that holds bundled deals/packages (DealsPackagesSeeder). */
export const DEALS_CATEGORY = 'Deals & Packages'

/** Groups a flat service list into `[category, services[]]` pairs, categories alphabetized. */
export function groupByCategory(services) {
  const byCategory = new Map()
  for (const service of services) {
    const key = service.category || 'Other'
    if (!byCategory.has(key)) byCategory.set(key, [])
    byCategory.get(key).push(service)
  }
  return Array.from(byCategory.entries()).sort(([a], [b]) => a.localeCompare(b))
}
