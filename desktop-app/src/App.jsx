import { useEffect, useState } from 'react'
import { SessionProvider } from './providers/SessionProvider'
import { useSession } from './providers/SessionContext'
import { CatalogProvider } from './providers/CatalogProvider'
import { CartProvider } from './providers/CartProvider'
import { platform } from './lib/platform'
import { useIdle } from './hooks/useIdle'
import { PosSidebar } from './components/layout/PosSidebar'
import { Spinner } from './components/ui/Feedback'
import { BrandMark } from './components/brand/BrandMark'
import { LoginScreen } from './screens/LoginScreen'
import { SaleScreen } from './screens/SaleScreen'
import { DealsScreen } from './screens/DealsScreen'
import { AppointmentsScreen } from './screens/AppointmentsScreen'
import { DisplayScreen } from './screens/DisplayScreen'
import { TillSettingsModal } from './components/layout/TillSettingsModal'

/** Minutes of inactivity before the till switches to the customer display. */
const IDLE_DISPLAY_MS = 10 * 60 * 1000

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
  const { branch } = useSession()
  const [screen, setScreen] = useState('sale')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [displayMode, setDisplayMode] = useState(false)
  const [prefs, setPrefs] = useState({})

  useEffect(() => {
    platform.prefs.get().then((stored) => setPrefs(stored ?? {}))
  }, [])

  // Left idle, the till shows the branded customer display (photo/video set
  // in the admin panel) until someone taps it.
  useIdle(IDLE_DISPLAY_MS, () => setDisplayMode(true), !displayMode)

  if (displayMode) return <DisplayScreen onExit={() => setDisplayMode(false)} />

  const Screen = SCREENS[screen] ?? SaleScreen

  return (
    <CatalogProvider key={branch?.uuid}>
      <CartProvider>
        <div className="flex h-full">
          <PosSidebar active={screen} onNavigate={setScreen} onOpenSettings={() => setSettingsOpen(true)} />
          <main className="flex min-w-0 flex-1 flex-col overflow-hidden bg-background">
            <Screen onNavigate={setScreen} prefs={prefs} />
          </main>
        </div>
        <TillSettingsModal isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} prefs={prefs} onPrefsChange={setPrefs} />
      </CartProvider>
    </CatalogProvider>
  )
}

function Gate() {
  const { status } = useSession()

  if (status === 'booting') {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-6 bg-background">
        <BrandMark className="h-16 w-16" />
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
