/**
 * Site-wide metadata used across Header, Footer, SEO tags, and contact
 * sections. Change the brand once here instead of hunting through JSX.
 *
 * Every canonical/OG/Twitter/sitemap URL is derived from `url`, so updating
 * it here is the only change needed if the production domain ever changes.
 *
 * Contact details are deliberately sparse: the salon has several branches,
 * and each branch's own phone, address and hours come from the API
 * (admin -> Branches). These are only the salon-wide fallbacks shown while
 * that data loads — never invent a phone number or street address here.
 */
export const SITE_CONFIG = {
  name: 'Jasmine Aesthetic Studio',
  fullName: "Jasmine Aesthetic Studio",
  tagline: 'Nails that start conversations.',
  description:
    "Jasmine Aesthetic Studio — manicures, pedicures, gel, acrylic extensions and hand-painted nail art at our branches in Lahore. Book online in a minute.",
  url: import.meta.env.VITE_SITE_URL || 'https://trendingnailbarbylaybs.com',
  locale: 'en_PK',
  themeColor: '#7a1628',
  contact: {
    phone: '',
    email: 'trendingnailbarbylaybs@gmail.com',
    address: 'Shop No. 5-A, First Floor, Mall One, 94-D1, Gulberg III, Lahore',
    addressCountry: 'PK',
    hours: 'Open daily · 11 AM – 11 PM',
    // Digits only, no punctuation — required format for wa.me links.
    // Empty until the salon shares its WhatsApp number (or sets a phone in
    // admin -> Website Settings, which takes precedence).
    whatsapp: '',
  },
  // Add real profile URLs here (and they'll show in the footer) once the
  // salon shares them — never link out to '#'.
  social: [],
}
