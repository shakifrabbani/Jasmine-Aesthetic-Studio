import { useCallback, useEffect, useState } from 'react'
import { SessionProvider } from './providers/SessionProvider'
import { useSession } from './providers/SessionContext'
import { CatalogProvider } from './providers/CatalogProvider'
import { CartProvider } from './providers/CartProvider'
import { platform } from './lib/platform'
import { useIdle } from './hooks/useIdle'
import { PosSidebar } from './components/layout/PosSidebar'
import { Spinner } from './components/ui/Feedback'
import { BrandLogo } from './components/brand/BrandMark'
import { LoginScreen } from './screens/LoginScreen'
import { SaleScreen } from './screens/SaleScreen'
import { DealsScreen } from './screens/DealsScreen'
import { AppointmentsScreen } from './screens/AppointmentsScreen'
import { TillSettingsModal } from './components/layout/TillSettingsModal'
import { Screensaver } from './components/screensaver/Screensaver'
import { DEFAULT_SCREENSAVER_MINUTES } from './lib/screensaver'

const SCREENS = {
  sale: SaleScreen,
  deals: DealsScreen,
  appointments: AppointmentsScreen,
}

/**
 * The signed-in till. Screen state is local (no router — a POS has a fixed
 * handful of screens); the cart and catalogue live in providers so they
 * survive switching screens. A fresh provider tree per branch session means
 * signing a different POS login in can never carry a cart across branches.
 */
function Till() {
  const { branch, user } = useSession()
  const [screen, setScreen] = useState('sale')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [screensaver, setScreensaver] = useState(false)
  const [prefs, setPrefs] = useState({})

  useEffect(() => {
    platform.prefs.get().then((stored) => setPrefs(stored ?? {}))
  }, [])

  // Left untouched, the till shows its screensaver (0 = never). It's drawn
  // over the till, never instead of it, so the cart and any open dialog are
  // still there on wake.
  const minutes = prefs.screensaverMinutes ?? DEFAULT_SCREENSAVER_MINUTES
  useIdle(minutes * 60 * 1000, () => setScreensaver(true), !screensaver)
  const wake = useCallback(() => setScreensaver(false), [])

  const Screen = SCREENS[screen] ?? SaleScreen

  return (
    <CatalogProvider key={`${user?.uuid}:${branch?.uuid}`}>
      <CartProvider>
        <div className="flex h-full">
          <PosSidebar
            active={screen}
            onNavigate={setScreen}
            onOpenSettings={() => setSettingsOpen(true)}
            onShowClientScreen={() => setScreensaver(true)}
          />
          <main className="flex min-w-0 flex-1 flex-col overflow-hidden bg-background">
            <Screen onNavigate={setScreen} prefs={prefs} />
          </main>
        </div>
        <TillSettingsModal
          isOpen={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          prefs={prefs}
          onPrefsChange={setPrefs}
          onPreviewScreensaver={() => {
            setSettingsOpen(false)
            setScreensaver(true)
          }}
        />
        {screensaver && <Screensaver onWake={wake} />}
      </CartProvider>
    </CatalogProvider>
  )
}

function Gate() {
  const { status } = useSession()

  if (status === 'booting') {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-6 bg-background">
        <BrandLogo className="h-32 w-32" />
        <Spinner label="Starting the till…" />
      </div>
    )
  }
  if (status === 'signedOut') return <LoginScreen />
  return <Till />
}

export default function App() {
  return (
    <SessionProvider>
      <Gate />
    </SessionProvider>
  )
}
