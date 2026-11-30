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
import { formatMoney, formatTime, localDateIso } from '../../lib/format'
import { METHOD_LABELS } from '../../lib/clinicBill'

const STATUS = { paid: ['green', 'Paid'], partial: ['amber', 'Part paid'], unpaid: ['red', 'Unpaid'], void: ['neutral', 'Cancelled'] }

/**
 * The clinic's bills for a day, or found by number or patient: collect what
 * is still owed and reprint a receipt. Cancelling a bill stays with the
 * clinic admin, in the admin panel.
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
        <TopBar title="Skin Clinic · Invoices" subtitle={clinic?.name} />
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
        title="Skin Clinic · Invoices"
        subtitle={term ? `Search: ${term}` : `Received ${formatMoney(total)} on these bills`}
        actions={
          <>
            {!term && <DayPicker value={date} onChange={setDate} allowFuture={false} />}
            <Button variant="ghost" size="sm" icon={RefreshCw} onClick={load} aria-label="Refresh" />
          </>
        }
      />
      <div className="scrollbar-thin flex-1 space-y-3 overflow-y-auto px-8 py-6 max-[1199px]:px-5">
        <TextField className="max-w-md" icon={Search} placeholder="Invoice number or patient name / phone" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search invoices" />
        {state.error && <ErrorBanner onRetry={load}>{state.error}</ErrorBanner>}
        {state.isLoading && state.rows.length === 0 ? (
          <Spinner label="Loading invoices…" />
        ) : state.rows.length === 0 ? (
          <EmptyState icon={FileText} title="No bills" description={term ? 'Nothing matches that search.' : 'No clinic bills on this day.'} />
        ) : (
          state.rows.map((row) => {
            const [tone, label] = STATUS[row.status] ?? ['neutral', row.status]
            const due = Number(row.remaining)
            return (
              <article key={row.uuid} className="flex items-center gap-5 rounded-2xl bg-white px-5 py-4 shadow-soft">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-neutral-900">
                    {row.number} <span className="font-normal text-neutral-500">· {formatTime(row.issued_at)}</span>
                  </p>
                  <p className="truncate text-sm text-neutral-600">{row.patient?.name ?? 'Walk-in'}</p>
                </div>
                <div className="text-right">
                  <p className="font-semibold tabular-nums text-neutral-900">{formatMoney(row.total)}</p>
                  {due > 0 && <p className="text-xs font-semibold text-warning">{formatMoney(due)} due</p>}
                </div>
                <Badge tone={tone}>{label}</Badge>
                <div className="flex shrink-0 gap-2">
                  {due > 0 && (
                    <Button size="sm" icon={HandCoins} onClick={() => setCollecting(row)}>
                      Collect
                    </Button>
                  )}
                  <Button variant="outline" size="sm" icon={Printer} isLoading={opening === row.uuid} onClick={() => open(row, 'Receipt')}>
                    Receipt
                  </Button>
                </div>
              </article>
            )
          })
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
      title={`Collect on ${invoice.number}`}
      footer={
        <Button size="lg" className="w-full" onClick={pay} isLoading={busy} disabled={!(Number(amount) > 0) || Number(amount) > Number(invoice.remaining)}>
          Record {formatMoney(Number(amount) || 0)}
        </Button>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-neutral-600">
          {invoice.patient?.name ?? 'Walk-in'} still owes <strong>{formatMoney(invoice.remaining)}</strong> of {formatMoney(invoice.total)}.
        </p>
        <TextField label="Amount (PKR)" type="number" min="1" max={invoice.remaining} value={amount} onChange={(e) => setAmount(e.target.value)} />
        <Segmented options={methods.map((value) => ({ value, label: METHOD_LABELS[value] ?? value }))} value={method} onChange={setMethod} size="lg" />
        {method !== 'cash' && <TextField label="Reference" value={reference} onChange={(e) => setReference(e.target.value)} />}
        {error && <p className="text-sm text-error">{error}</p>}
      </div>
    </Modal>
  )
}
