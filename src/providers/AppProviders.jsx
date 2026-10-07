import { ThemeProvider } from './ThemeProvider'
import { SeoSettingsProvider } from './SeoSettingsProvider'

/**
 * Single composition point for global providers. Add new ones here
 * (auth, query client, toast, etc.) instead of nesting them in main.jsx —
 * keeps the render tree flat as the app grows.
 */
export function AppProviders({ children }) {
  return (
    <ThemeProvider>
      <SeoSettingsProvider>{children}</SeoSettingsProvider>
    </ThemeProvider>
  )
}
