import { useCallback, useEffect, useMemo, useState } from 'react'
import { CloudOff } from 'lucide-react'
import { SessionProvider } from './providers/SessionProvider'
import { useSession } from './providers/SessionContext'
import { SyncProvider } from './providers/SyncProvider'
import { RegisterProvider } from './providers/RegisterProvider'
import { useRegister } from './providers/RegisterContext'
import { CatalogProvider } from './providers/CatalogProvider'
import { TabsProvider } from './providers/TabsProvider'
import { CartProvider } from './providers/CartProvider'
import { platform } from './lib/platform'
import { printLayout } from './lib/paper'
import { PrinterContext } from './providers/PrinterContext'
import { useIdle } from './hooks/useIdle'
import { PosSidebar } from './components/layout/PosSidebar'
import { Spinner } from './components/ui/Feedback'
import { Button } from './components/ui/Button'
import { TopBar } from './components/layout/TopBar'
import { DayOpenForm } from './components/register/DayOpenForm'
import { BrandLogo } from './components/brand/BrandMark'
import { LoginScreen } from './screens/LoginScreen'
import { SaleScreen } from './screens/SaleScreen'
import { DealsScreen } from './screens/DealsScreen'
import { AppointmentsScreen } from './screens/AppointmentsScreen'
import { PendingBillsScreen } from './screens/PendingBillsScreen'
import { CounterScreen } from './screens/CounterScreen'
import { TillSettingsModal } from './components/layout/TillSettingsModal'
import { Screensaver } from './components/screensaver/Screensaver'
import { ClinicProvider } from './providers/ClinicProvider'
import { ClinicBillScreen } from './screens/clinic/ClinicBillScreen'
import { ClinicAppointmentsScreen } from './screens/clinic/ClinicAppointmentsScreen'
import { ClinicInvoicesScreen } from './screens/clinic/ClinicInvoicesScreen'
import { DEFAULT_SCREENSAVER_MINUTES } from './lib/screensaver'

const SCREENS = {
  sale: SaleScreen,
  deals: DealsScreen,
  appointments: AppointmentsScreen,
  pending: PendingBillsScreen,
  counter: CounterScreen,
}
// The skin clinic's screens, for a POS login that may bill the clinic too.
const CLINIC_SCREENS = {
  bill: ClinicBillScreen,
  appointments: ClinicAppointmentsScreen,
  invoices: ClinicInvoicesScreen,
}
// Selling needs an open counter: these screens show Day Open until it is.
const NEEDS_OPEN_COUNTER = new Set(['sale', 'deals'])

// Stands in for Services or Deals & Packages until the counter is open; once it is, the screen the
// cashier chose shows by itself. It sends nowhere: a "go to Services" when opening finished could land
// after the cashier had already moved on, and take them back (QA 2026-12-04).
function DayOpenScreen() {
  return (
    <div className="flex h-full flex-1 flex-col">
      <TopBar title="Day Open" subtitle="Open the counter before taking the first payment." />
      <div className="flex flex-1 items-start justify-center overflow-y-auto px-8 py-12">
        <div className="w-[440px] rounded-2xl bg-white p-6 shadow-soft">
          <DayOpenForm />
        </div>
      </div>
    </div>
  )
}

/**
 * The signed-in till: the Aesthetic Studio and, when its POS login may bill
 * it too, the Skin Clinic, switched from the sidebar like the admin panel's
 * tabs. Screen state is local (no router — a POS has a fixed
 * handful of screens); the bills, counter and catalogue live in providers so
 * they survive switching screens. A fresh provider tree per branch session
 * means signing a different POS login in can never carry a bill across
 * branches.
 */
function Till() {
  const { branch, user, clinic } = useSession()
  const screens = <TillScreens />
  return (
    <SyncProvider key={`${user?.uuid}:${branch?.uuid}`}>
      <RegisterProvider>
        <CatalogProvider>
          <TabsProvider>
            <CartProvider>{clinic ? <ClinicProvider>{screens}</ClinicProvider> : screens}</CartProvider>
          </TabsProvider>
        </CatalogProvider>
      </RegisterProvider>
    </SyncProvider>
  )
}

function TillScreens() {
  const register = useRegister()
  const { clinic } = useSession()
  const [screen, setScreen] = useState('sale')
  const [clinicScreen, setClinicScreen] = useState('bill')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [screensaver, setScreensaver] = useState(false)
  const [prefs, setPrefs] = useState({})

  useEffect(() => {
    platform.prefs.get().then((stored) => setPrefs(stored ?? {}))
  }, [])

  // Which business this till last showed; the clinic only while the login may bill it.
  const workspace = clinic && prefs.workspace === 'clinic' ? 'clinic' : 'studio'
  const switchWorkspace = useCallback(async (next) => setPrefs(await platform.prefs.set({ workspace: next })), [])

  // How wide this till's printer really prints (its driver), so every
  // receipt is laid out to fit — asked again when the printer is changed.
  const [geometry, setGeometry] = useState(null)
  useEffect(() => {
    let cancelled = false
    platform.printerGeometry(prefs.printerName ?? null).then((found) => !cancelled && setGeometry(found))
    return () => {
      cancelled = true
    }
  }, [prefs.printerName])
  const printer = useMemo(() => ({ ...printLayout(prefs.paperWidth, geometry), geometry }), [prefs.paperWidth, geometry])

  // Left untouched, the till shows its screensaver (0 = never). It's drawn
  // over the till, never instead of it, so the cart and any open dialog are
  // still there on wake.
  const minutes = prefs.screensaverMinutes ?? DEFAULT_SCREENSAVER_MINUTES
  useIdle(minutes * 60 * 1000, () => setScreensaver(true), !screensaver)
  const wake = useCallback(() => setScreensaver(false), [])

  const Screen =
    workspace === 'clinic'
      ? (CLINIC_SCREENS[clinicScreen] ?? ClinicBillScreen)
      : register.needsDayOpen && NEEDS_OPEN_COUNTER.has(screen)
        ? DayOpenScreen
        : (SCREENS[screen] ?? SaleScreen)
  const navigate = workspace === 'clinic' ? setClinicScreen : setScreen

  return (
    <PrinterContext.Provider value={printer}>
      <div className="flex h-full">
        <PosSidebar
          workspace={workspace}
          onSwitchWorkspace={switchWorkspace}
          active={workspace === 'clinic' ? clinicScreen : screen}
          onNavigate={navigate}
          onOpenSettings={() => setSettingsOpen(true)}
          onShowClientScreen={() => setScreensaver(true)}
        />
        <main className="flex min-w-0 flex-1 flex-col overflow-hidden bg-background">
          <Screen key={workspace} onNavigate={navigate} prefs={prefs} />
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
    </PrinterContext.Provider>
  )
}

/** Offline past the allowed window: everything is kept; the till waits for the server. */
function LockedScreen() {
  const { notice, revalidate, logout } = useSession()
  const [busy, setBusy] = useState(false)
  const retry = async () => {
    setBusy(true)
    try {
      await revalidate()
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="flex h-full flex-col items-center justify-center gap-5 bg-background px-6 text-center">
      <BrandLogo className="h-20" />
      <CloudOff size={32} className="text-error" />
      <p className="max-w-md text-sm text-neutral-600">{notice}</p>
      <div className="flex gap-3">
        <Button onClick={retry} isLoading={busy}>
          Try again
        </Button>
        <Button variant="outline" onClick={logout}>
          Sign in again
        </Button>
      </div>
    </div>
  )
}

function Gate() {
  const { status } = useSession()

  if (status === 'booting') {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-6 bg-background">
        <BrandLogo className="h-24" />
        <Spinner label="Starting the till…" />
      </div>
    )
  }
  if (status === 'signedOut') return <LoginScreen />
  if (status === 'locked') return <LockedScreen />
  return <Till />
}

export default function App() {
  return (
    <SessionProvider>
      <Gate />
    </SessionProvider>
  )
}
