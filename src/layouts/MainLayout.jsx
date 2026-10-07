import { Outlet } from 'react-router-dom'
import { Header } from '@/components/common/Header'
import { Footer } from '@/components/common/Footer'
import { ErrorBoundary } from '@/components/common/ErrorBoundary'
import { useIsHomeRoute } from '@/hooks/useIsHomeRoute'
import { useScrollToHash } from '@/hooks/useScrollToHash'
import { cn } from '@/utils/cn'

export function MainLayout() {
  const isHome = useIsHomeRoute()
  useScrollToHash()

  return (
    <div className="bg-background flex min-h-screen flex-col">
      {/* On Home the nav must float over the Hero (transparent-then-solid);
          normal in-flow sticky positioning would just reveal the page
          background instead of the hero behind it. Other routes have no
          hero to overlap, so they keep the simpler in-flow sticky nav. */}
      <div className={cn(isHome && 'fixed inset-x-0 top-0 z-100')}>
        <Header />
      </div>
      <main className="flex-1">
        <ErrorBoundary>
          <Outlet />
        </ErrorBoundary>
      </main>
      <Footer />
    </div>
  )
}
