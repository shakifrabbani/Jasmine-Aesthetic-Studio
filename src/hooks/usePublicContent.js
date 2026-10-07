import { useFetch } from '@/hooks/useFetch'
import { publicApi } from '@/services/api/public'

// Home's own aggregate fetch lives in providers/HomeContentProvider instead
// of here — every homepage section needs a slice of the same payload, and a
// shared context means one network call instead of nine.

export function useAboutPageContent() {
  return useFetch(() => publicApi.about(), [])
}

/** Active branches — the "Our Branches" section, Contact, and the booking form's branch step. */
export function usePublicBranches() {
  return useFetch(() => publicApi.branches(), [])
}

export function usePublicServices(params) {
  // ?branch=<uuid>: that branch's menu at its prices; otherwise the salon menu.
  return useFetch(() => publicApi.services(params), [params?.category, params?.featured, params?.gender, params?.branch])
}

/**
 * @param {{featured?: boolean, service?: string[], branch?: string}} [params]
 *   `service` narrows to staff qualified for at least one of these service
 *   uuids; `branch` (a branch uuid) to staff working at that branch
 */
export function usePublicStaff(params) {
  // Depend on a derived string, not the array reference itself — callers
  // recompute their selected-services array every render, and using that
  // array directly as a dep would refetch (and re-render) every render.
  const serviceKey = params?.service?.join(',') ?? ''
  return useFetch(() => publicApi.staff(params), [params?.featured, serviceKey, params?.branch])
}

export function usePublicCategories() {
  return useFetch(() => publicApi.categories(), [])
}

export function usePublicGallery(params) {
  return useFetch(() => publicApi.gallery(params), [params?.category, params?.featured])
}

export function usePublicTestimonials(params) {
  return useFetch(() => publicApi.testimonials(params), [params?.featured])
}

export function usePublicReviews() {
  return useFetch(() => publicApi.reviews(), [])
}

export function usePublicPricing() {
  return useFetch(() => publicApi.pricing(), [])
}

export function usePublicOffers() {
  return useFetch(() => publicApi.offers(), [])
}

export function usePublicFaqs(params) {
  return useFetch(() => publicApi.faqs(params), [params?.category])
}

/** Salon-wide settings (contact info, hours, socials, booking rules) — used on every page, not just Home. */
export function useWebsiteSettings() {
  return useFetch(() => publicApi.settings(), [])
}

export function useGlobalSeo() {
  return useFetch(() => publicApi.seo(), [])
}

/** Footer content (Quick Links, Services Links, social handles) — used by the persistent Footer, on every page. */
export function useFooterContent() {
  return useFetch(() => publicApi.footer(), [])
}
