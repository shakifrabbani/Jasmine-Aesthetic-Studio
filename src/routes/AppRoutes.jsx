import { lazy, Suspense } from 'react'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom'
import { MainLayout } from '@/layouts/MainLayout'
import { Loader } from '@/components/ui'
import { ROUTES, STUDIO_BASE } from '@/constants/routes'
import Home from '@/pages/Home'

// Home ships eagerly, in the main bundle — it's where nearly every visitor
// lands first, so splitting it out would only insert a loading flash before
// its (much taller) content replaces the fallback, which is a real
// layout-shift regression (measured: it swings CLS from ~0 to 0.4, since the
// persistent Footer jumps from just below the fallback to the real page
// bottom). About/404 are reached by in-app navigation after the app has
// already stabilized, so lazy-loading them has no such cost.
const About = lazy(() => import('@/pages/About'))
const Privacy = lazy(() => import('@/pages/Privacy'))
const Terms = lazy(() => import('@/pages/Terms'))
const Services = lazy(() => import('@/pages/Services'))
const Deals = lazy(() => import('@/pages/Deals'))
const Education = lazy(() => import('@/pages/Education'))
const Book = lazy(() => import('@/pages/Book'))
const NotFound = lazy(() => import('@/pages/NotFound'))

function PageFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <Loader size="lg" />
    </div>
  )
}

function withSuspense(element) {
  return <Suspense fallback={<PageFallback />}>{element}</Suspense>
}

const router = createBrowserRouter([
  {
    path: ROUTES.HOME,
    element: <MainLayout />,
    children: [
      { index: true, element: <Home /> },
      { path: ROUTES.ABOUT.slice(1), element: withSuspense(<About />) },
      { path: ROUTES.PRIVACY.slice(1), element: withSuspense(<Privacy />) },
      { path: ROUTES.TERMS.slice(1), element: withSuspense(<Terms />) },
      { path: ROUTES.SERVICES.slice(1), element: withSuspense(<Services />) },
      { path: ROUTES.DEALS.slice(1), element: withSuspense(<Deals />) },
      { path: ROUTES.EDUCATION.slice(1), element: withSuspense(<Education />) },
      { path: ROUTES.BOOK.slice(1), element: withSuspense(<Book />) },
      // Legacy URLs — preserve any bookmarks/links to the old separate
      // Ladies/Gents pages (removed — the salon now has one unified menu).
      { path: 'services/male', element: <Navigate to="/services" replace /> },
      { path: 'services/female', element: <Navigate to="/services" replace /> },
      { path: '*', element: withSuspense(<NotFound />) },
    ],
  },
], { basename: STUDIO_BASE })

/** The Aesthetic Studio's website, at /aestheticstudio. */
export function AppRoutes() {
  return <RouterProvider router={router} />
}
