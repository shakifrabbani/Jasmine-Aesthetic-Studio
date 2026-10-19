import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, Printer, RotateCcw } from 'lucide-react'
import { useSession } from '../../providers/SessionContext'
import { platform } from '../../lib/platform'
import { formatMoney } from '../../lib/format'
import { Button } from '../ui/Button'
import { Receipt } from './Receipt'
import { PrintableReceipt } from './PrintableReceipt'

/**
 * Shown after a sale or appointment checkout (and for reprints from Sales
 * History): the receipt preview plus Print / New sale. Prints automatically
 * once when the till has "Print receipts automatically" switched on, on the
 * till's paper width.
 */
export function ReceiptView({ invoice, tendered, onDone, doneLabel = 'New sale', title = 'Payment received', autoPrint = false, paperWidth }) {
  const { branch, settings } = useSession()
  const currency = settings?.currency ?? 'PKR'
  const [printState, setPrintState] = useState({ status: 'idle', message: null })
  const printedOnce = useRef(false)

  const print = async () => {
    setPrintState({ status: 'printing', message: null })
    const result = await platform.print()
    setPrintState(
      result.success
        ? { status: 'done', message: 'Sent to the printer.' }
        : { status: 'error', message: `Print failed${result.error ? `: ${result.error}` : ''}. Check the receipt printer in Settings.` },
    )
  }

  useEffect(() => {
    if (!autoPrint || printedOnce.current) return
    printedOnce.current = true
    // Let the receipt paint before handing the page to the printer.
    const id = setTimeout(print, 300)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPrint])

  const change = tendered != null && invoice.payment_method === 'cash' ? Math.max(0, Number(tendered) - Number(invoice.total)) : null

  return (
    <div className="scrollbar-thin flex h-full flex-1 gap-10 overflow-y-auto px-10 py-8">
      <div className="flex w-[360px] shrink-0 flex-col gap-5 pt-4">
        <div className="rounded-2xl bg-success-tint p-6 text-success">
          <CheckCircle2 size={34} />
          <p className="mt-3 font-display text-2xl font-semibold">{title}</p>
          <p className="mt-1 text-sm">
            Invoice <strong>{invoice.invoice_number}</strong> · {formatMoney(invoice.total, currency)}
          </p>
        </div>

        {change != null && tendered > 0 && (
          <div className="rounded-2xl border-2 border-primary bg-primary-tint p-6 text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-primary-text">Give change</p>
            <p className="mt-1 text-4xl font-bold text-primary-text">{formatMoney(change, currency)}</p>
          </div>
        )}

        <Button size="xl" icon={Printer} onClick={print} isLoading={printState.status === 'printing'}>
          Print receipt
        </Button>
        {printState.message && (
          <p className={`text-sm ${printState.status === 'error' ? 'text-error' : 'text-success'}`}>{printState.message}</p>
        )}
        <Button size="lg" variant="outline" icon={RotateCcw} onClick={onDone}>
          {doneLabel}
        </Button>
      </div>

      <div className="flex-1 py-4">
        <Receipt invoice={invoice} branch={invoice.branch ?? branch} salonName={settings?.salon_name} currency={currency} tendered={tendered} />
      </div>
      <PrintableReceipt paperWidth={paperWidth} invoice={invoice} branch={invoice.branch ?? branch} salonName={settings?.salon_name} currency={currency} tendered={tendered} />
    </div>
  )
}
