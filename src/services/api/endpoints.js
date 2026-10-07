/**
 * Centralized API path strings — feature modules build requests from these
 * instead of hardcoding path segments, so a backend route rename is a
 * one-line change.
 */
export const ENDPOINTS = {
  appointments: '/appointments',
  // No-auth endpoints consumed by this site's own content — every admin
  // edit made in the Website CMS shows up here without a rebuild.
  public: {
    home: '/public/home',
    about: '/public/about',
    branches: '/public/branches',
    services: '/public/services',
    categories: '/public/categories',
    staff: '/public/staff',
    appointments: {
      store: '/public/appointments',
      checkAvailability: '/public/appointments/check-availability',
    },
    gallery: '/public/gallery',
    testimonials: '/public/testimonials',
    reviews: '/public/reviews',
    pricing: '/public/pricing',
    offers: '/public/offers',
    faqs: '/public/faqs',
    settings: '/public/settings',
    seo: '/public/seo',
    footer: '/public/footer',
  },
}
