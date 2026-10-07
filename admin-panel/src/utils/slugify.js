/** Client-side approximation of Laravel's Str::slug() for a live preview only — the backend is the source of truth and re-generates/dedupes server-side. */
export function slugify(value) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}
