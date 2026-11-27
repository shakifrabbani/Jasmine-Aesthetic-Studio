import { Outlet } from 'react-router-dom'
import { Header } from '@/components/common/Header'
import { Footer } from '@/components/common/Footer'
import { ErrorBoundary } from '@/components/common/ErrorBoundary'
import { useScrollToHash } from '@/hooks/useScrollToHash'

export function MainLayout() {
  useScrollToHash()

  return (
    <div className="bg-background flex min-h-screen flex-col">
      {/* The header is a crimson band on every page, as the clinic's. */}
      <div className="sticky top-0 z-100">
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
