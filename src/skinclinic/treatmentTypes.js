import { responsiveImage } from '@/utils/responsiveImage'

const facial = responsiveImage('clinic-korean-hydra').src
const laser = responsiveImage('clinic-full-face').src
const prp = responsiveImage('clinic-prp-face-exosome-serum-mesotherapy').src
const skin = responsiveImage('clinic-chemical-peel').src

/**
 * The clinic's four kinds of treatment, each with its own picture. A treatment
 * added in the admin panel belongs to one by its Category, or else by what its
 * name says; `match` is tried in this order, so a "laser facial" is laser.
 */
export const TREATMENT_TYPES = [
  { slug: 'prp', title: 'PRP Treatments', image: prp, match: /\bprp\b|platelet/i, text: 'Platelet-rich plasma treatment after a consultation with the doctor.' },
  { slug: 'skin', title: 'Skin Treatments', image: skin, match: /skin|peel|acne|pigment|scar/i, text: 'A treatment plan for tone, texture and radiance.' },
  { slug: 'laser', title: 'Laser Treatments', image: laser, match: /laser/i, text: 'Laser treatment, planned session by session.' },
  { slug: 'facial', title: 'Facial Treatments', image: facial, match: /facial/i, text: 'A cleansing, calming facial chosen for your skin.' },
]

const MATCH_ORDER = ['prp', 'laser', 'facial', 'skin'].map((slug) => TREATMENT_TYPES.find((type) => type.slug === slug))

/** The type a treatment belongs to, or undefined. */
export function typeOf({ name, category }) {
  const named = category?.trim().toLowerCase()
  return (
    TREATMENT_TYPES.find((type) => type.title.toLowerCase() === named) ??
    MATCH_ORDER.find((type) => type.match.test(category ?? '')) ??
    MATCH_ORDER.find((type) => type.match.test(name))
  )
}

/** The photo added in the admin panel, or the picture of the treatment's type. */
export const pictureOf = (treatment) => treatment.image_url ?? typeOf(treatment)?.image
