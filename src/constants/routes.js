/**
 * One site, two businesses. The router of each adds its own base to every
 * <Link>, so the paths below stay relative to the studio. Only plain <a href>
 * and absolute URLs need a base spelled out.
 */
export const STUDIO_BASE = '/aestheticstudio'
export const CLINIC_BASE = '/skinclinic'

/** Centralized path strings — import these instead of hardcoding route strings. */
export const ROUTES = {
  HOME: '/',
  ABOUT: '/about',
  PRIVACY: '/privacy',
  TERMS: '/terms',
  SERVICES: '/services',
  DEALS: '/deals',
  EDUCATION: '/education',
  BOOK: '/book',
}
