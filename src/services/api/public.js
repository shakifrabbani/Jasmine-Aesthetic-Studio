import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'

/**
 * How long an answer of a `/public/*` endpoint is reused. Settings, footer,
 * SEO and branches are asked for by nearly every page; within this window a
 * second page gets them from here instead of the network. That keeps a
 * visitor well inside the API's per-IP rate limit (a mobile network puts many
 * visitors behind one IP) and makes moving between pages instant.
 */
const REUSE_FOR_MS = 60_000
const answers = new Map()

/** GET a public endpoint and unwrap its `data`, reusing a recent identical request. */
function get(url, params) {
  const key = `${url}?${new URLSearchParams(Object.entries(params ?? {}).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString()}`
  const hit = answers.get(key)
  if (hit && Date.now() - hit.at < REUSE_FOR_MS) return hit.promise
  const promise = apiClient.get(url, params ? { params } : undefined).then(({ data }) => data.data)
  answers.set(key, { at: Date.now(), promise })
  // A failed request is not kept: the next page asks again.
  promise.catch(() => answers.delete(key))
  return promise
}

/**
 * Thin wrappers around the backend's no-auth `/public/*` endpoints — every
 * function here returns just the `data` payload (the envelope's `success`/
 * `message` fields aren't needed by the UI). Each backend route already
 * filters to published/active/featured rows, so nothing here needs to
 * re-filter — this layer is just fetch + unwrap.
 */
export const publicApi = {
  clinic: () => get('/public/clinic'),
  home: () => get(ENDPOINTS.public.home),

  about: () => get(ENDPOINTS.public.about),

  /** Active branches, each with its effective (own or salon-wide) opening hours. */
  branches: () => get(ENDPOINTS.public.branches),

  services: (params = {}) => get(ENDPOINTS.public.services, params),

  categories: () => get(ENDPOINTS.public.categories),

  staff: (params = {}) => get(ENDPOINTS.public.staff, params),

  gallery: (params = {}) => get(ENDPOINTS.public.gallery, params),

  testimonials: (params = {}) => get(ENDPOINTS.public.testimonials, params),

  reviews: () => get(ENDPOINTS.public.reviews),

  pricing: () => get(ENDPOINTS.public.pricing),

  offers: () => get(ENDPOINTS.public.offers),

  faqs: (params = {}) => get(ENDPOINTS.public.faqs, params),

  settings: () => get(ENDPOINTS.public.settings),

  seo: () => get(ENDPOINTS.public.seo),

  footer: () => get(ENDPOINTS.public.footer),
}
