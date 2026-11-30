import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, Printer, RotateCcw } from 'lucide-react'
import { platform } from '../../lib/platform'
import { formatMoney } from '../../lib/format'
import { Button } from '../ui/Button'
import { ClinicReceipt } from './ClinicReceipt'
import { PrintableReceipt } from './PrintableReceipt'

/** After a clinic bill or payment (and for reprints): the receipt, Print, and back to the counter. */
export function ClinicReceiptView({ invoice, clinic, tendered, notice, onDone, doneLabel = 'New bill', title = 'Bill saved', autoPrint = false, paperWidth }) {
  const [printState, setPrintState] = useState({ status: 'idle', message: null })
  const printedOnce = useRef(false)
  const due = Number(invoice.remaining ?? 0)
  const change = tendered != null && tendered > 0 ? Math.max(0, Number(tendered) - Number(invoice.paid_amount)) : null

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
    if (!autoPrint || printedOnce.current) return undefined
    printedOnce.current = true
    const id = setTimeout(print, 300)
    return () => clearTimeout(id)
  }, [autoPrint])

  return (
    <div className="scrollbar-thin flex h-full flex-1 gap-10 overflow-y-auto px-10 py-8">
      <div className="flex w-[360px] shrink-0 flex-col gap-5 pt-4">
        <div className={`rounded-2xl p-6 ${due > 0 ? 'bg-warning-tint text-warning' : 'bg-success-tint text-success'}`}>
          <CheckCircle2 size={34} />
          <p className="mt-3 font-display text-2xl font-semibold">{title}</p>
          <p className="mt-1 text-sm">
            Invoice <strong>{invoice.number}</strong> · {formatMoney(invoice.total)}
          </p>
          {due > 0 && <p className="mt-1 text-sm font-semibold">{formatMoney(due)} still due</p>}
        </div>

        {notice && <p className="rounded-xl bg-warning-tint px-4 py-3 text-sm text-warning">{notice}</p>}

        {change != null && change > 0 && (
          <div className="rounded-2xl border-2 border-primary bg-primary-tint p-6 text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-primary-text">Give change</p>
            <p className="mt-1 text-4xl font-bold text-primary-text">{formatMoney(change)}</p>
          </div>
        )}

        <Button size="xl" icon={Printer} onClick={print} isLoading={printState.status === 'printing'}>
          Print receipt
        </Button>
        {printState.message && <p className={`text-sm ${printState.status === 'error' ? 'text-error' : 'text-success'}`}>{printState.message}</p>}
        <Button size="lg" variant="outline" icon={RotateCcw} onClick={onDone}>
          {doneLabel}
        </Button>
      </div>

      <div className="flex-1 py-4">
        <ClinicReceipt invoice={invoice} clinic={clinic} tendered={tendered} />
      </div>
      <PrintableReceipt paperWidth={paperWidth}>
        <ClinicReceipt invoice={invoice} clinic={clinic} tendered={tendered} />
      </PrintableReceipt>
    </div>
  )
}
