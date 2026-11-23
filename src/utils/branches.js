import { SITE_CONFIG } from '@/config/site'

/**
 * Where a branch is, as a maps search: its street address and city only.
 * Prefixing the salon's name ("Jasmine Aesthetic Studio …") made Google match a
 * different salon's listing, since this one isn't on Google Maps yet. A
 * branch with no address at all falls back to the salon's own address.
 */
function locationQuery(branch, fallback) {
  const parts = [branch.address, branch.city].filter(Boolean)
  return parts.length > 0 ? `${parts.join(', ')}, Pakistan` : fallback
}

/** Google Maps link for a branch: its own pinned link if set, else a search for its address. */
export function branchDirectionsUrl(branch, fallback = SITE_CONFIG.contact.address) {
  if (branch.map_url) return branch.map_url
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(locationQuery(branch, fallback))}`
}

/** Free-text location the map embed centres on. */
export function branchMapQuery(branch, fallback = SITE_CONFIG.contact.address) {
  return locationQuery(branch, fallback)
}
