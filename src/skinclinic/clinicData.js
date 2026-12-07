import { createContext, useContext } from 'react'
import { apiClient } from '@/services/api/client'
import { TREATMENT_TYPES } from './treatmentTypes'

export const CLINIC_NAME = 'Jasmine Skin Clinic'

/** From the Brand Guidelines (pages 3 and 4), word for word. */
export const BRAND_STORY = {
  statement: 'Skin is personal. So is the way we care for it.',
  belief:
    'Jasmine Skin Clinic is a skin and aesthetics clinic built on one belief: every face deserves a plan, not a package. We pair proven, medical-grade treatments with an unhurried, personal approach, so every client leaves understood, cared for and visibly radiant.',
  promises: [
    ['Consult', 'Listen first'],
    ['Treat', 'Proven care'],
    ['Glow', 'Lasting results'],
  ],
  mission: 'To bring safe, science-led skin care to every client in a space that feels calm, personal and quietly luxurious.',
  vision: 'To be the most trusted name in skin health and aesthetics: the clinic people recommend to the ones they love.',
  values: [
    ['Care', 'Every client is listened to before anything is recommended.'],
    ['Precision', 'Proven treatments, careful protocols, measured results.'],
    ['Trust', 'Honest advice, clear pricing, never any pressure.'],
    ['Radiance', 'Results that look like you, only brighter.'],
  ],
}

/**
 * Shown until the API answers, and while the clinic has not added its own
 * treatments in the admin panel. No prices, doctors or claims here: those
 * only ever come from the clinic.
 */
const FALLBACK_TREATMENTS = TREATMENT_TYPES.map(({ slug, title, text }) => ({ uuid: slug, name: title, description: text }))

export const FALLBACK = {
  categories: [],
  clinic: { name: CLINIC_NAME, tagline: 'Where Science Meets Radiance', phone: '0311 2222505', online_booking: true },
  treatments: FALLBACK_TREATMENTS,
  team: [],
  packages: [],
  certificates: [],
  gallery: [],
  youtube_shorts: [],
}

export const ClinicDataContext = createContext({ ...FALLBACK, isLive: false, isLoading: false })
export const useClinicData = () => useContext(ClinicDataContext)

export const clinicSiteApi = {
  load: async () => {
    const { data } = await apiClient.get('/public/clinic')
    const live = data.data
    return { ...live, categories: live.categories ?? [], certificates: live.certificates ?? [], gallery: live.gallery ?? [], clinic: { ...FALLBACK.clinic, ...Object.fromEntries(Object.entries(live.clinic).filter(([, v]) => v !== null)) }, treatments: live.treatments.length > 0 ? live.treatments : FALLBACK_TREATMENTS, hasTreatments: live.treatments.length > 0 }
  },
  book: async (values) => (await apiClient.post('/public/clinic/appointments', values)).data,
}

export const money = (value) => (value === null || value === undefined ? null : new Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR', maximumFractionDigits: 0 }).format(Number(value)))

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
const time = (value) => new Date(`2000-01-01T${value}`).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })

/** The clinic's social profiles as [network, url] pairs, in a fixed order. */
export const socialLinks = (clinic) => ['facebook', 'instagram', 'tiktok', 'youtube'].map((n) => [n, clinic.social_links?.[n]]).filter(([, url]) => url)

/** A wa.me link for a Pakistani mobile number ("0311 2222506" -> https://wa.me/923112222506), or null. */
export const whatsappLink = (number) => {
  const digits = number?.replace(/\D/g, '').replace(/^0/, '92')
  return digits ? `https://wa.me/${digits}` : null
}

/** Directions to the clinic on Google Maps, from its address. */
export const mapsLink = (clinic) => {
  const place = [clinic.address, clinic.city].filter(Boolean).join(', ')
  return place ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${clinic.name}, ${place}`)}` : null
}

/** [['Monday', '10:00 AM – 8:00 PM'], …], or [] when the clinic has not set its hours. */
export function openingHours(hours) {
  if (!hours) return []
  return DAYS.filter((d) => hours[d]).map((d) => [d[0].toUpperCase() + d.slice(1), hours[d].closed ? 'Closed' : `${time(hours[d].open)} – ${time(hours[d].close)}`])
}
