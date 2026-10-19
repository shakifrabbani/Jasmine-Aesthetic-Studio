import { useEffect, useRef, useState } from 'react'
import { LogOut, MonitorPlay, Printer, RefreshCw } from 'lucide-react'
import { useSession } from '../../providers/SessionContext'
import { useCatalog } from '../../providers/CatalogContext'
import { platform, isDesktop } from '../../lib/platform'
import { env } from '../../config/env'
import { DEFAULT_SCREENSAVER_MINUTES, SCREENSAVER_OPTIONS } from '../../lib/screensaver'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Feedback'
import { PrintableReceipt } from '../receipt/PrintableReceipt'
import { PAPER_WIDTHS, paperWidthOf } from '../../lib/paper'
import { usePrintLayout } from '../../providers/PrinterContext'

/**
 * The few things only this computer can set — its receipt printer, paper
 * width, auto-print and screensaver delay — plus reloading the menu and signing out. Everything else
 * (sales history, invoices, expenses, team, branch details, POS logins) is
 * the Branch Admin's, in the web admin panel.
 */
export function TillSettingsModal({ isOpen, onClose, prefs, onPrefsChange, onPreviewScreensaver }) {
  const { branch, user, settings, logout } = useSession()
  const { reload: reloadCatalog } = useCatalog()
  const [printers, setPrinters] = useState([])
  const [appInfo, setAppInfo] = useState(null)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState(null)
  const [showTest, setShowTest] = useState(false)
  const layout = usePrintLayout(prefs.paperWidth)
  // Hides the test copy a moment after printing — cancelled by the next test,
  // which would otherwise lose its copy halfway and print a blank strip.
  const hideTest = useRef(null)
  useEffect(() => () => clearTimeout(hideTest.current), [])

  useEffect(() => {
    if (!isOpen) return
    platform.printers().then(setPrinters).catch(() => setPrinters([]))
    platform.appInfo().then(setAppInfo)
  }, [isOpen])

  const update = async (patch) => onPrefsChange(await platform.prefs.set(patch))

  const testPrint = async () => {
    clearTimeout(hideTest.current)
    setTesting(true)
    setTestResult(null)
    setShowTest(true)
    await new Promise((resolve) => setTimeout(resolve, 200))
    const result = await platform.print()
    setTesting(false)
    setTestResult(result.success ? 'Test receipt sent to the printer.' : `Print failed${result.error ? `: ${result.error}` : ''}.`)
    hideTest.current = setTimeout(() => setShowTest(false), 1500)
  }

  const sampleInvoice = {
    invoice_number: `${branch?.code ?? 'TEST'}-TEST-00000`,
    created_at: new Date().toISOString(),
    customer: { name: 'Test client', phone: '0300 0000000' },
    served_by: { name: user?.name ?? 'Test' },
    items: [{ description: 'Test print', quantity: 1, unit_price: 0, amount: 0 }],
    subtotal: 0,
    discount_amount: 0,
    tax_amount: 0,
    total: 0,
    paid_amount: 0,
    payment_method: 'cash',
  }

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title="Till settings"
        width="max-w-md"
        footer={
          <div className="flex items-center justify-between gap-2">
            <Button variant="outline" icon={LogOut} onClick={logout}>
              Sign out of this till
            </Button>
            <Button onClick={onClose}>Done</Button>
          </div>
        }
      >
        <div className="space-y-5 text-sm">
          <div className="rounded-xl bg-neutral-50 px-4 py-3">
            <p className="font-semibold">{branch?.name}</p>
            <p className="text-xs text-neutral-500">
              {user?.email} · {user?.role_label}
            </p>
          </div>

          <section>
            <h3 className="mb-2 flex items-center gap-2 font-semibold">
              <Printer size={16} className="text-primary" /> Receipt printer
            </h3>
            {isDesktop ? (
              <select
                value={prefs.printerName ?? ''}
                onChange={(e) => update({ printerName: e.target.value || null })}
                aria-label="Receipt printer"
                className="h-11 w-full rounded-xl border border-neutral-200 bg-white px-3.5 text-sm focus:border-primary focus:outline-none"
              >
                <option value="">System default printer</option>
                {printers.map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.displayName}
                    {p.isDefault ? ' (default)' : ''}
                  </option>
                ))}
              </select>
            ) : (
              <p className="text-neutral-500">Running in a browser — receipts use the browser&apos;s print dialog.</p>
            )}
            <select
              value={paperWidthOf(prefs.paperWidth)}
              onChange={(e) => update({ paperWidth: e.target.value === 'auto' ? 'auto' : Number(e.target.value) })}
              aria-label="Receipt paper width"
              className="mt-2 h-11 w-full rounded-xl border border-neutral-200 bg-white px-3.5 text-sm focus:border-primary focus:outline-none"
            >
              {PAPER_WIDTHS.map((option) => (
                <option key={option.value} value={option.value}>
                  Paper: {option.label}
                </option>
              ))}
            </select>
            {layout.geometry ? (
              <p className="mt-2 text-xs text-neutral-500" data-testid="printer-width">
                {layout.geometry.printer} prints {layout.geometry.printableWidthMm} mm wide ({layout.geometry.paper}) — receipts are laid out {layout.widthMm} mm wide to fit.
                {layout.geometry.printableWidthMm < 60 && paperWidthOf(prefs.paperWidth) !== 58 && (
                  <span className="mt-1 block text-warning">
                    Its Windows driver is set to narrow (58 mm) paper. For the full 80 mm roll, open Printers → {layout.geometry.printer} → Printing preferences and choose the 80 mm paper size.
                  </span>
                )}
              </p>
            ) : (
              isDesktop && <p className="mt-2 text-xs text-neutral-500">The printer&apos;s width couldn&apos;t be read — receipts use the roll width chosen here.</p>
            )}
            <p className="mt-1 text-xs text-neutral-500">
              Receipt cut off on both sides? The printer itself is set to print 58 mm wide — choose &ldquo;58 mm roll&rdquo; here (or set the printer to 80 mm).
            </p>
            <label className="mt-3 flex items-center gap-2.5">
              <input type="checkbox" checked={Boolean(prefs.autoPrint)} onChange={(e) => update({ autoPrint: e.target.checked })} className="h-4 w-4 accent-primary" />
              Print the receipt automatically after every sale
            </label>
            <Button variant="soft" icon={Printer} className="mt-3" onClick={testPrint} isLoading={testing}>
              Print a test receipt
            </Button>
            {testResult && <p className="mt-2 text-neutral-600">{testResult}</p>}
          </section>

          <section className="border-t border-neutral-100 pt-4">
            <h3 className="mb-2 flex items-center gap-2 font-semibold">
              <MonitorPlay size={16} className="text-primary" /> Screensaver
            </h3>
            <div className="flex items-center gap-2">
              <select
                value={prefs.screensaverMinutes ?? DEFAULT_SCREENSAVER_MINUTES}
                onChange={(e) => update({ screensaverMinutes: Number(e.target.value) })}
                aria-label="Screensaver delay"
                className="h-11 min-w-0 flex-1 rounded-xl border border-neutral-200 bg-white px-3.5 text-sm focus:border-primary focus:outline-none"
              >
                {SCREENSAVER_OPTIONS.map(({ minutes, label }) => (
                  <option key={minutes} value={minutes}>
                    {label}
                  </option>
                ))}
              </select>
              <Button variant="soft" icon={MonitorPlay} onClick={onPreviewScreensaver}>
                Preview
              </Button>
            </div>
            <p className="mt-2 text-xs text-neutral-500">
              Shows the logo, the time and this branch&apos;s deals while the till is idle — or the lock-screen photo/video set in the admin
              panel. The bill on screen is kept; tap to carry on.
            </p>
          </section>

          <section className="flex items-center justify-between gap-3 border-t border-neutral-100 pt-4">
            <div className="text-xs text-neutral-500">
              <p>App version {appInfo?.version ?? '…'}</p>
              <p>{env.apiUrl.replace(/\/api\/v1\/?$/, '')}</p>
              <p>F11 full screen · Ctrl+Shift+Q quits</p>
            </div>
            <Button variant="outline" size="sm" icon={RefreshCw} onClick={reloadCatalog}>
              Reload menu
            </Button>
          </section>
        </div>
      </Modal>

      {/* The test receipt — printed, never shown on screen. */}
      {showTest && (
        <PrintableReceipt paperWidth={prefs.paperWidth} invoice={sampleInvoice} branch={branch} salonName={settings?.salon_name} currency={settings?.currency ?? 'PKR'} />
      )}
    </>
  )
}
