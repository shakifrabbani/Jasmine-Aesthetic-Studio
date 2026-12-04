import { useCallback, useEffect, useState } from 'react'
import { FileText, HandCoins, Printer, RefreshCw, Search } from 'lucide-react'
import { clinicApi } from '../../api/clinicApi'
import { apiErrorMessage } from '../../api/client'
import { useSession } from '../../providers/SessionContext'
import { TopBar } from '../../components/layout/TopBar'
import { Button } from '../../components/ui/Button'
import { DayPicker } from '../../components/ui/DayPicker'
import { TextField } from '../../components/ui/Field'
import { Badge, EmptyState, ErrorBanner, Modal, Segmented, Spinner } from '../../components/ui/Feedback'
import { ClinicReceiptView } from '../../components/receipt/ClinicReceiptView'
import { formatMoney, formatPhone, formatTime, localDateIso } from '../../lib/format'
import { METHOD_LABELS } from '../../lib/clinicBill'

const STATUS = { paid: ['green', 'Paid'], partial: ['amber', 'Part paid'], unpaid: ['red', 'Unpaid'], void: ['neutral', 'Cancelled'] }

/**
 * The clinic's bills for a day, or found by number or patient: take payment
 * on what is still owed and reprint a receipt. Laid out as the Studio's
 * Pending bills (one list, the amount owed on the right, Take payment).
 * Cancelling a bill stays with the clinic admin, in the admin panel.
 */
export function ClinicInvoicesScreen({ prefs }) {
  const { clinic } = useSession()
  const [date, setDate] = useState(localDateIso())
  const [search, setSearch] = useState('')
  const [term, setTerm] = useState('')
  const [state, setState] = useState({ rows: [], isLoading: true, error: null })
  const [collecting, setCollecting] = useState(null)
  const [receipt, setReceipt] = useState(null)
  const [opening, setOpening] = useState(null)

  useEffect(() => {
    const id = setTimeout(() => setTerm(search.trim()), 350)
    return () => clearTimeout(id)
  }, [search])

  const load = useCallback(() => {
    setState((prev) => ({ ...prev, isLoading: true, error: null }))
    // A search looks through every day; otherwise the chosen day's bills.
    clinicApi
      .invoices(term ? { search: term } : { from: date, to: date })
      .then((page) => setState({ rows: page.data ?? [], isLoading: false, error: null }))
      .catch((error) => setState({ rows: [], isLoading: false, error: apiErrorMessage(error) }))
  }, [date, term])

  useEffect(load, [load])

  const open = async (row, title) => {
    setOpening(row.uuid)
    try {
      setReceipt({ invoice: await clinicApi.invoice(row.uuid), title })
    } catch (error) {
      setState((prev) => ({ ...prev, error: apiErrorMessage(error) }))
    } finally {
      setOpening(null)
    }
  }

  if (receipt) {
    return (
      <div className="flex h-full flex-1 flex-col">
        <TopBar title="Invoices" subtitle={clinic?.name} />
        <ClinicReceiptView
          invoice={receipt.invoice}
          clinic={clinic}
          title={receipt.title}
          doneLabel="Back to invoices"
          autoPrint={receipt.title === 'Payment received' && prefs.autoPrint}
          paperWidth={prefs.paperWidth}
          onDone={() => {
            setReceipt(null)
            load()
          }}
        />
      </div>
    )
  }

  const total = state.rows.filter((r) => r.status !== 'void').reduce((sum, r) => sum + Number(r.paid_amount), 0)

  return (
    <div className="flex h-full flex-1 flex-col">
      <TopBar
        title="Invoices"
        subtitle={term ? `Search: ${term}` : `The clinic's bills of the day · received ${formatMoney(total)}`}
        actions={
          <>
            {!term && <DayPicker value={date} onChange={setDate} allowFuture={false} />}
            <Button variant="outline" icon={RefreshCw} isLoading={state.isLoading} onClick={load}>
              Refresh
            </Button>
          </>
        }
      />
      <div className="scrollbar-thin flex-1 space-y-4 overflow-y-auto px-8 py-6 max-[1199px]:px-5">
        <TextField className="max-w-md" icon={Search} placeholder="Search by patient name, phone or bill number" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search invoices" />
        {state.error && <ErrorBanner onRetry={load}>{state.error}</ErrorBanner>}
        {state.isLoading && state.rows.length === 0 ? (
          <Spinner label="Loading invoices…" />
        ) : state.rows.length === 0 ? (
          <EmptyState icon={FileText} title="No bills" description={term ? 'Nothing matches that search.' : 'No clinic bills on this day.'} />
        ) : (
          <div className="divide-y divide-neutral-100 rounded-2xl bg-white shadow-soft">
            {state.rows.map((row) => {
              const [tone, label] = STATUS[row.status] ?? ['neutral', row.status]
              const due = Number(row.remaining)
              const phone = formatPhone(row.patient?.phone)
              return (
                <div key={row.uuid} className="flex items-center gap-4 px-5 py-3.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">
                      {row.patient?.name ?? 'Walk-in'} {phone && <span className="font-normal text-neutral-500">· {phone}</span>}
                    </p>
                    <p className="truncate text-xs text-neutral-500">
                      {row.number} · {formatTime(row.issued_at)} · total {formatMoney(row.total)}, paid {formatMoney(row.paid_amount)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={`text-lg font-bold tabular-nums ${due > 0 ? 'text-warning' : 'text-neutral-900'}`}>{formatMoney(due > 0 ? due : row.total)}</p>
                    <Badge tone={tone}>{label}</Badge>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    {due > 0 && (
                      <Button size="sm" icon={HandCoins} onClick={() => setCollecting(row)}>
                        Take payment
                      </Button>
                    )}
                    <Button variant="outline" size="sm" icon={Printer} isLoading={opening === row.uuid} onClick={() => open(row, 'Receipt')}>
                      Receipt
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
      {collecting && (
        <CollectModal
          invoice={collecting}
          methods={clinic?.payment_methods}
          onClose={() => setCollecting(null)}
          onPaid={(paid) => {
            setCollecting(null)
            setReceipt({ invoice: paid, title: 'Payment received' })
          }}
        />
      )}
    </div>
  )
}

function CollectModal({ invoice, methods = ['cash', 'card', 'bank_transfer', 'online'], onClose, onPaid }) {
  const [amount, setAmount] = useState(String(Number(invoice.remaining)))
  const [method, setMethod] = useState('cash')
  const [reference, setReference] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const pay = async () => {
    setBusy(true)
    setError(null)
    try {
      onPaid(await clinicApi.payInvoice(invoice.uuid, { amount: Number(amount), method, reference: reference.trim() || null }))
    } catch (failure) {
      setError(apiErrorMessage(failure, 'The payment was not recorded.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={`Take payment — ${invoice.number}`}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={pay} isLoading={busy} disabled={!(Number(amount) > 0) || Number(amount) > Number(invoice.remaining)}>
            Take {formatMoney(Number(amount) || 0)}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-neutral-600">
          {invoice.patient?.name ?? 'Walk-in'} owes <strong>{formatMoney(invoice.remaining)}</strong> on this bill (of {formatMoney(invoice.total)}).
        </p>
        <TextField label="Amount *" type="number" min="1" max={invoice.remaining} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <Segmented options={methods.map((value) => ({ value, label: METHOD_LABELS[value] ?? value }))} value={method} onChange={setMethod} />
        {method !== 'cash' && <TextField placeholder="Transaction / approval reference (optional)" value={reference} onChange={(e) => setReference(e.target.value)} />}
        {error && <p className="rounded-xl bg-error-tint px-3 py-2 text-sm text-error">{error}</p>}
      </div>
    </Modal>
  )
}
