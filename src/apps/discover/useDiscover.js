import { useFetch } from '@/hooks/useFetch'
import { publicApi } from '@/services/api/public'
import { excludeMaleServices } from '@/utils/excludeMaleServices'
import { CLINIC_BASE, STUDIO_BASE } from '@/constants/routes'
import { pictureOf } from '@/skinclinic/treatmentTypes'

export const BUSINESS = {
  studio: { name: 'Aesthetic Studio', short: 'Studio', base: STUDIO_BASE },
  clinic: { name: 'Skin Clinic', short: 'Clinic', base: CLINIC_BASE },
}

export function studioPicture(item) {
  if (item.image_url) return item.image_url
  const text = `${item.name} ${item.category}`
  if (/nail|manicure|pedicure/i.test(text)) return '/hero/jasmine-hero-1.webp'
  if (/skin|facial|wax|massage/i.test(text)) return '/hero/jasmine-hero-2.webp'
  return '/hero/jasmine-hero-3.webp'
}

const tag = (items, business) =>
  (items ?? []).map((item) => ({ ...item, business, key: `${business}-${item.uuid}` }))
// Alternate the two businesses so both are represented at the start of each collection.
export function interleave(left, right) {
  return Array.from({ length: Math.max(left.length, right.length) }, (_, i) => [left[i], right[i]])
    .flat()
    .filter(Boolean)
}

async function load() {
  const sources = {
    clinic: publicApi.clinic,
    services: publicApi.services,
    settings: publicApi.settings,
    staff: publicApi.staff,
    gallery: publicApi.gallery,
    branches: publicApi.branches,
  }
  const results = await Promise.allSettled(Object.values(sources).map((fetch) => fetch()))
  const data = Object.fromEntries(
    Object.keys(sources).map((key, i) => [
      key,
      results[i].status === 'fulfilled' ? results[i].value : null,
    ]),
  )
  const unavailable = Object.keys(sources).filter((_, i) => results[i].status === 'rejected')
  const studio = tag(excludeMaleServices(data.services), 'studio').map((s) => ({
    ...s,
    image: studioPicture(s),
    book: `${STUDIO_BASE}/book?service=${s.uuid}`,
    showPrice: data.settings?.show_service_prices === true,
  }))
  const clinic = tag(data.clinic?.treatments, 'clinic').map((t) => ({
    ...t,
    image: pictureOf(t) || '/hero/jasmine-clinic-hero.webp',
    book: `${CLINIC_BASE}/book?treatment=${t.uuid}`,
    showPrice: true,
  }))
  return {
    ...data,
    unavailable,
    locations: [
      ...(data.branches?.length
        ? data.branches.map((branch) => ({
            ...branch,
            key: `studio-${branch.uuid}`,
            name: `Jasmine Aesthetic Studio - ${branch.name}`,
            phone: branch.phone || data.settings?.phone,
            email: branch.email || data.settings?.email,
            bookHref: `${STUDIO_BASE}/book?branch=${encodeURIComponent(branch.slug || branch.uuid)}`,
          }))
        : data.settings
          ? [
              {
                ...data.settings,
                key: 'studio',
                name: 'Jasmine Aesthetic Studio',
                bookHref: `${STUDIO_BASE}/book`,
              },
            ]
          : []),
      ...(data.clinic?.clinic
        ? [{ ...data.clinic.clinic, key: 'clinic', bookHref: `${CLINIC_BASE}/book` }]
        : []),
    ],
    catalog: interleave(
      studio.filter((s) => s.category !== 'Deals & Packages'),
      clinic,
    ),
    packages: interleave(
      studio.filter((s) => s.category === 'Deals & Packages'),
      tag(data.clinic?.packages, 'clinic').map((p) => ({
        ...p,
        image: '/hero/jasmine-clinic-hero.webp',
        book: `${CLINIC_BASE}/packages`,
        showPrice: true,
      })),
    ),
    people: interleave(
      tag(data.staff, 'studio').map((p) => ({
        ...p,
        image: p.photo_url,
        role: p.designation || p.specialization,
      })),
      tag(data.clinic?.team, 'clinic').map((p) => ({
        ...p,
        image: p.image_url,
        role: p.title || p.kind,
      })),
    ),
    media: interleave(
      tag(data.gallery, 'studio').map((g) => ({
        ...g,
        uuid: `studio-${g.uuid}`,
        kind: 'photo',
        media_url: g.image_url,
      })),
      tag(data.clinic?.gallery, 'clinic').map((g) => ({ ...g, uuid: `clinic-${g.uuid}` })),
    ).filter((g) => g.media_url),
  }
}

export function useDiscover() {
  const { data, isLoading } = useFetch(load, [])
  return { ...data, isLoading }
}
