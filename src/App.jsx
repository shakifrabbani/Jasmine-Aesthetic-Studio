import { lazy, Suspense } from 'react'
import { CLINIC_BASE, STUDIO_BASE } from '@/constants/routes'

// Each business is its own bundle: a clinic visitor never downloads the studio.
const Studio = lazy(() => import('@/apps/StudioApp'))
const Clinic = lazy(() => import('@/skinclinic/ClinicApp'))
const Gateway = lazy(() => import('@/apps/Gateway'))

const under = (path, base) => path === base || path.startsWith(`${base}/`)

// Addresses from before the site held two businesses, and easy misspellings.
const STUDIO_PAGES = /^\/(about|privacy|terms|services|deals|education|book)(\/|$)/
const ALIASES = [
  [/^\/(asthetic-?studio|aesthetic-studio)(?=\/|$)/i, STUDIO_BASE],
  [/^\/(skin-clinic|clinic)(?=\/|$)/i, CLINIC_BASE],
  // The panel's own address ends in a slash.
  [/^\/(admin-?pann?el|admin)(\/|$)/i, '/admin-panel/'],
]

function redirectFor({ pathname, search, hash }) {
  if (STUDIO_PAGES.test(pathname)) return STUDIO_BASE + pathname + search + hash
  if (pathname.startsWith('/admin-panel/')) return null
  for (const [pattern, base] of ALIASES) if (pattern.test(pathname)) return pathname.replace(pattern, base) + search + hash
  // Old homepage links such as /#contact.
  if (pathname === '/' && /^#(services|team|gallery|pricing|contact|reviews|faq)$/.test(hash)) return `${STUDIO_BASE}/${hash}`
  return null
}

function App() {
  const { pathname } = window.location
  const redirect = redirectFor(window.location)
  if (redirect) {
    window.location.replace(redirect)
    return null
  }

  return <Suspense fallback={null}>{under(pathname, STUDIO_BASE) ? <Studio /> : under(pathname, CLINIC_BASE) ? <Clinic /> : <Gateway />}</Suspense>
}

export default App
