import { Provider as ReduxProvider } from 'react-redux'
import { QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { BrowserRouter } from 'react-router-dom'
import { store } from '@/app/store'
import { queryClient } from '@/app/queryClient'
import { ToastProvider } from '@/components/ui/toast/ToastProvider'
import { BranchQueryProvider } from '@/providers/BranchQueryProvider'
import { SessionProvider } from '@/providers/SessionProvider'

export function AppProviders({ children }) {
  return (
    <ReduxProvider store={store}>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <SessionProvider>
            {/* Matches vite.config.js's `base` — both apps share one origin during local dev (see ../../vite.config.js's proxy). */}
            <BranchQueryProvider>
              <BrowserRouter basename="/admin-panel">{children}</BrowserRouter>
            </BranchQueryProvider>
          </SessionProvider>
        </ToastProvider>
        {import.meta.env.DEV && <ReactQueryDevtools initialIsOpen={false} />}
      </QueryClientProvider>
    </ReduxProvider>
  )
}
