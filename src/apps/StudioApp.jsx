import { useLayoutEffect } from 'react'
import { AppProviders } from '@/providers/AppProviders'
import { AppRoutes } from '@/routes/AppRoutes'

/** The Aesthetic Studio's website. */
export default function StudioApp() {
  useLayoutEffect(() => {
    document.documentElement.dataset.brand = 'studio'
  }, [])

  return (
    <AppProviders>
      <AppRoutes />
    </AppProviders>
  )
}
