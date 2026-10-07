import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'

/**
 * Thin wrappers around the backend's no-auth `/public/*` endpoints — every
 * function here returns just the `data` payload (the envelope's `success`/
 * `message` fields aren't needed by the UI). Each backend route already
 * filters to published/active/featured rows, so nothing here needs to
 * re-filter — this layer is just fetch + unwrap.
 */
export const publicApi = {
  home: async () => {
    const { data } = await apiClient.get(ENDPOINTS.public.home)
    return data.data
  },

  about: async () => {
    const { data } = await apiClient.get(ENDPOINTS.public.about)
    return data.data
  },

  /** Active branches, each with its effective (own or salon-wide) opening hours. */
  branches: async () => {
    const { data } = await apiClient.get(ENDPOINTS.public.branches)
    return data.data
  },

  services: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.public.services, { params })
    return data.data
  },

  categories: async () => {
    const { data } = await apiClient.get(ENDPOINTS.public.categories)
    return data.data
  },

  staff: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.public.staff, { params })
    return data.data
  },

  gallery: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.public.gallery, { params })
    return data.data
  },

  testimonials: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.public.testimonials, { params })
    return data.data
  },

  reviews: async () => {
    const { data } = await apiClient.get(ENDPOINTS.public.reviews)
    return data.data
  },

  pricing: async () => {
    const { data } = await apiClient.get(ENDPOINTS.public.pricing)
    return data.data
  },

  offers: async () => {
    const { data } = await apiClient.get(ENDPOINTS.public.offers)
    return data.data
  },

  faqs: async (params = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.public.faqs, { params })
    return data.data
  },

  settings: async () => {
    const { data } = await apiClient.get(ENDPOINTS.public.settings)
    return data.data
  },

  seo: async () => {
    const { data } = await apiClient.get(ENDPOINTS.public.seo)
    return data.data
  },

  footer: async () => {
    const { data } = await apiClient.get(ENDPOINTS.public.footer)
    return data.data
  },
}
