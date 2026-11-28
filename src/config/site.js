/**
 * Site-wide metadata used across Header, Footer, SEO tags, and contact
 * sections. Change the brand once here instead of hunting through JSX.
 *
 * Every canonical/OG/Twitter/sitemap URL is derived from `url`, so updating
 * it here is the only change needed if the production domain ever changes.
 *
 * Contact details come from the API (admin -> Website Settings, Branches).
 * These are only the fallbacks shown while that data loads or until it is
 * filled in: the studio shares the clinic's premises in Depalpur.
 */
export const SITE_CONFIG = {
  name: 'Jasmine Aesthetic Studio',
  fullName: "Jasmine Aesthetic Studio",
  tagline: 'Hair, nails, makeup and more, done with care.',
  description:
    'Jasmine Aesthetic Studio in Depalpur — hair treatments, nails and extensions, waxing, massage, and party and bridal makeup. Book online in a minute.',
  // The address the site is opened at, unless a build names its domain (VITE_SITE_URL).
  url: import.meta.env.VITE_SITE_URL || (typeof window !== 'undefined' ? window.location.origin : 'https://jasmineskinclinic.com'),
  locale: 'en_PK',
  themeColor: '#7a1628',
  contact: {
    phone: '',
    email: 'jasmineskinclinic01@gmail.com',
    address: 'Main Okara Road, Paracha Basti, Near MI City, Depalpur',
    addressCountry: 'PK',
    hours: 'Open daily · 9 AM – 9 PM',
    // Digits only, no punctuation — required format for wa.me links.
    // Empty until the salon shares its WhatsApp number (or sets a phone in
    // admin -> Website Settings, which takes precedence).
    whatsapp: '923112222506',
  },
  // Add real profile URLs here (and they'll show in the footer) once the
  // salon shares them — never link out to '#'.
  social: [],
}
