/** Google Maps link for a branch: its own pinned link if set, else a search for its address. */
export function branchDirectionsUrl(branch) {
  if (branch.map_url) return branch.map_url
  const query = [branch.name, branch.address, branch.city, 'Pakistan'].filter(Boolean).join(', ')
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
}

/** Free-text location the map embed centres on. */
export function branchMapQuery(branch) {
  return [`Trending Nail Bar ${branch.name}`, branch.address, branch.city, 'Pakistan'].filter(Boolean).join(', ')
}
