import { useEffect, useLayoutEffect, useState } from 'react'
import { MotionConfig } from 'framer-motion'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import symbolIcon from '@/assets/clinic/icon.svg'
import { CLINIC_BASE } from '@/constants/routes'
import { ThemeProvider } from '@/providers/ThemeProvider'
import { ClinicLayout } from './ClinicLayout'
import { AboutPage, ContactPage, DoctorsPage, GalleryPage, HomePage, NotFoundPage, PackagesPage, TreatmentsPage } from './ClinicPages'
import { BookPage } from './BookPage'
import { clinicSiteApi, ClinicDataContext, FALLBACK } from './clinicData'

const router = createBrowserRouter(
  [
    {
      path: '/',
      element: <ClinicLayout />,
      children: [
        { index: true, element: <HomePage /> },
        { path: 'treatments', element: <TreatmentsPage /> },
        { path: 'packages', element: <PackagesPage /> },
        { path: 'doctors', element: <DoctorsPage /> },
        { path: 'gallery', element: <GalleryPage /> },
        { path: 'about', element: <AboutPage /> },
        { path: 'contact', element: <ContactPage /> },
        { path: 'book', element: <BookPage /> },
        { path: '*', element: <NotFoundPage /> },
      ],
    },
  ],
  { basename: CLINIC_BASE },
)

/** The skin clinic's website, at /skinclinic. The page never waits for the API: details fill in when it answers. */
export default function ClinicApp() {
  // isLoading: the API has not answered yet — pages hold the space for what is coming rather than say "coming soon".
  const [data, setData] = useState({ ...FALLBACK, isLive: false, isLoading: true })

  // The clinic's palette, typefaces and tab icon (Brand Guidelines), in place of the studio's.
  useLayoutEffect(() => {
    document.documentElement.dataset.brand = 'clinic'
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#7e0f1b')
    document.head.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"]').forEach((link) => link.remove())
    const icon = Object.assign(document.createElement('link'), { rel: 'icon', type: 'image/svg+xml', href: symbolIcon })
    document.head.append(icon)
  }, [])

  useEffect(() => {
    document.head.querySelectorAll('[data-seo-static]').forEach((tag) => tag.remove())
    let current = true
    clinicSiteApi
      .load()
      .then((live) => current && setData({ ...live, isLive: true, isLoading: false }))
      .catch(() => current && setData((d) => ({ ...d, isLoading: false })))
    return () => {
      current = false
    }
  }, [])

  return (
    <ThemeProvider>
      <MotionConfig reducedMotion="user">
        <ClinicDataContext.Provider value={data}>
          <RouterProvider router={router} />
        </ClinicDataContext.Provider>
      </MotionConfig>
    </ThemeProvider>
  )
}
