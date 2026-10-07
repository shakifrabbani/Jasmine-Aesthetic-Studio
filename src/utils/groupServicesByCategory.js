import { formatCurrency } from '@/utils/currency'

/**
 * Groups a flat, backend service list into `{id, label, services}` category
 * buckets (categories alphabetized) — the shape both the public price-guide
 * page (`ServicePriceList`) and the booking form's `ServiceChecklist` render.
 * Each service entry keeps its real `uuid` and numeric `priceValue` alongside
 * the display-ready `price` string, so a selection-driven consumer (the
 * checklist) has what it needs without a second pass over the same data.
 * @param {object[]} services raw items from usePublicServices
 * @param {string} [currency] ISO 4217 code, e.g. "PKR"
 */
export function groupServicesByCategory(services, currency) {
  const byCategory = new Map()

  for (const service of services) {
    const key = service.category || 'Other'
    if (!byCategory.has(key)) byCategory.set(key, [])
    byCategory.get(key).push({
      uuid: service.uuid,
      name: service.name,
      description: service.description || '',
      price: formatCurrency(service.effective_price, currency),
      priceValue: service.effective_price,
      durationMinutes: service.duration_minutes,
    })
  }

  return Array.from(byCategory.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([label, services]) => ({ id: label, label, services }))
}
