import { useState } from 'react'
import { ArrowDownCircle, ArrowUpCircle, Lock, Receipt as ReceiptIcon } from 'lucide-react'
import { apiErrorMessage } from '../api/client'
import { useRegister } from '../providers/RegisterContext'
import { useSession } from '../providers/SessionContext'
import { useSync } from '../providers/SyncContext'
import { amountProblem, closingDifference } from '../lib/register'
import { formatDateTime, formatMoney } from '../lib/format'
import { TopBar } from '../components/layout/TopBar'
import { DayOpenForm } from '../components/register/DayOpenForm'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Feedback'
import { SelectField, TextArea, TextField } from '../components/ui/Field'

const MOVEMENTS = {
  cash_in: { title: 'Cash into the drawer', hint: 'e.g. change from the bank', icon: ArrowDownCircle },
  cash_out: { title: 'Cash out of the drawer', hint: 'e.g. moved to the safe', icon: ArrowUpCircle },
  expense: { title: 'Petty-cash expense', hint: 'e.g. cotton pads from the market', icon: ReceiptIcon },
}
const EXPENSE_CATEGORIES = [
  { value: 'products', label: 'Products' },
  { value: 'maintenance', label: 'Maintenance' },
  { value: 'utilities', label: 'Utilities' },
  { value: 'marketing', label: 'Marketing' },
  { value: 'other', label: 'Other' },
]

/**
 * The counter: Day Open, the drawer as it stands (what the till expects to
 * be in it), cash in / out and petty-cash expenses, and Counter Close —
 * count the drawer, see the difference, say why if there is one.
 */
export function CounterScreen() {
  const register = useRegister()
  const { settings } = useSession()
  const { connection } = useSync()
  const currency = settings?.currency ?? 'PKR'
  const [movement, setMovement] = useState(null)
  const [closing, setClosing] = useState(false)
  const money = (n) => formatMoney(n, currency)

  if (!register.available) {
    return (
      <div className="flex h-full flex-1 flex-col">
        <TopBar title="Counter" />
        <p className="m-8 rounded-xl bg-neutral-50 px-4 py-3 text-sm text-neutral-500">This server doesn&apos;t keep counter sessions yet — the till sells as before.</p>
      </div>
    )
  }

  if (!register.session) {
    return (
      <div className="flex h-full flex-1 flex-col">
        <TopBar title="Counter" subtitle="Day Open before the first client; Counter Close at the end of the shift." />
        <div className="scrollbar-thin flex flex-1 gap-8 overflow-y-auto px-8 py-8">
          <div className="w-[420px] shrink-0 rounded-2xl bg-white p-6 shadow-soft">
            <DayOpenForm />
          </div>
          {register.lastClose && <CloseSummary close={register.lastClose} money={money} onDismiss={register.dismissLastClose} />}
        </div>
      </div>
    )
  }

  const s = register.session
  const d = register.drawer
  const byMethod = s.figures?.collected ?? []

  return (
    <div className="flex h-full flex-1 flex-col">
      <TopBar title={`Counter${s.counter_name ? ` — ${s.counter_name}` : ''}`} subtitle={`Opened ${formatDateTime(s.opened_at)}${s.opened_by ? ` by ${s.opened_by}` : ''} with ${money(s.opening_cash)}`} />
      <div className="scrollbar-thin flex-1 space-y-6 overflow-y-auto px-8 py-6">
        {register.notice && <p className="rounded-xl bg-warning-tint px-4 py-3 text-sm text-warning">{register.notice}</p>}

        <div className="grid grid-cols-3 gap-5">
          <div className="col-span-1 rounded-2xl border-2 border-primary bg-primary-tint p-6">
            <p className="text-xs font-semibold uppercase tracking-widest text-primary-text">Cash expected in the drawer</p>
            <p className="mt-2 text-4xl font-bold text-primary-text" data-testid="expected-cash">
              {money(d.expected)}
            </p>
            {d.unsynced > 0 && <p className="mt-2 text-xs text-primary-text">Includes {d.unsynced} transaction{d.unsynced === 1 ? '' : 's'} still to sync.</p>}
          </div>
          <div className="col-span-2 rounded-2xl bg-white p-6 shadow-soft">
            <dl className="grid grid-cols-2 gap-x-8 gap-y-2 text-sm">
              <Figure label="Opening cash" value={money(d.opening)} />
              <Figure label="Cash collected" value={`+ ${money(d.cashCollected)}`} />
              <Figure label="Cash in" value={`+ ${money(d.cashIn)}`} />
              <Figure label="Cash refunded" value={`− ${money(d.cashRefunded)}`} />
              <Figure label="Cash out" value={`− ${money(d.cashOut)}`} />
              <Figure label="Petty-cash expenses" value={`− ${money(d.expenses)}`} />
            </dl>
            {byMethod.length > 0 && (
              <div className="mt-4 border-t border-neutral-100 pt-3 text-xs text-neutral-500">
                Collected on the server so far:{' '}
                {byMethod
                  .filter((m) => Number(m.amount) > 0)
                  .map((m) => `${m.label ?? m.method} ${money(m.amount)}`)
                  .join(' · ') || 'nothing yet'}
                {s.figures?.recoveries_total > 0 && ` · of which earlier bills ${money(s.figures.recoveries_total)}`}
                {s.figures?.outstanding_total > 0 && ` · left unpaid ${money(s.figures.outstanding_total)}`}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          {Object.entries(MOVEMENTS).map(([type, m]) => (
            <Button key={type} variant="outline" size="lg" icon={m.icon} onClick={() => setMovement(type)}>
              {m.title}
            </Button>
          ))}
          <Button variant="dark" size="lg" icon={Lock} className="ml-auto" onClick={() => setClosing(true)}>
            Counter Close
          </Button>
        </div>
        {connection === 'offline' && <p className="text-xs text-neutral-500">Offline: everything here is kept on the till and sent when it is back online.</p>}
      </div>

      {movement && <MovementModal type={movement} currency={currency} onClose={() => setMovement(null)} />}
      {closing && <CloseModal expected={d.expected} unsynced={d.unsynced} currency={currency} onClose={() => setClosing(false)} />}
    </div>
  )
}

function Figure({ label, value }) {
  return (
    <div className="flex justify-between gap-3 border-b border-dashed border-neutral-100 py-1">
      <dt className="text-neutral-500">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  )
}

function MovementModal({ type, currency, onClose }) {
  const { recordMovement } = useRegister()
  const m = MOVEMENTS[type]
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const [category, setCategory] = useState('other')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  const save = async () => {
    const problem = amountProblem(amount) ?? (reason.trim() ? null : 'Say what the cash is for.')
    if (problem) return setError(problem)
    setBusy(true)
    setError(null)
    try {
      await recordMovement({ type, amount: Number(amount), reason: reason.trim(), expenseCategory: type === 'expense' ? category : undefined })
      onClose()
    } catch (err) {
      setError(apiErrorMessage(err, 'It could not be recorded.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={m.title}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} isLoading={busy}>
            Record {amount ? formatMoney(amount, currency) : ''}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <TextField label="Amount *" type="number" min="0" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <TextField label="What for *" value={reason} onChange={(e) => setReason(e.target.value)} placeholder={m.hint} maxLength={255} />
        {type === 'expense' && <SelectField label="Expense category" options={EXPENSE_CATEGORIES} value={category} onChange={(e) => setCategory(e.target.value)} />}
        {error && <p className="rounded-xl bg-error-tint px-3 py-2 text-sm text-error">{error}</p>}
      </div>
    </Modal>
  )
}

function CloseModal({ expected, unsynced, currency, onClose }) {
  const { closeCounter } = useRegister()
  const [counted, setCounted] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const typed = amountProblem(counted, { allowZero: true }) === null
  const diff = typed ? closingDifference(counted, expected) : null

  const close = async () => {
    const problem = amountProblem(counted, { allowZero: true })
    if (problem) return setError(problem)
    if (diff.needsReason && !note.trim()) return setError(`The drawer is ${diff.kind === 'short' ? 'short' : 'over'} by ${formatMoney(Math.abs(diff.difference), currency)} — say why.`)
    setBusy(true)
    setError(null)
    try {
      await closeCounter({ counted: Number(counted), note: note.trim() })
      onClose()
    } catch (err) {
      setError(apiErrorMessage(err, 'The counter could not be closed.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Counter Close"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="dark" icon={Lock} onClick={close} isLoading={busy}>
            Close the counter
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-neutral-600">
          Count the cash in the drawer. The till expects <strong>{formatMoney(expected, currency)}</strong>.
        </p>
        <TextField label="Counted cash *" type="number" min="0" inputMode="decimal" value={counted} onChange={(e) => setCounted(e.target.value)} />
        {diff && (
          <p
            data-testid="close-difference"
            className={`rounded-xl px-3 py-2 text-sm font-semibold ${diff.kind === 'exact' ? 'bg-success-tint text-success' : diff.kind === 'short' ? 'bg-error-tint text-error' : 'bg-warning-tint text-warning'}`}
          >
            {diff.kind === 'exact' ? 'Matches exactly.' : `${diff.kind === 'short' ? 'Short' : 'Over'} by ${formatMoney(Math.abs(diff.difference), currency)}`}
          </p>
        )}
        <TextArea label={diff?.needsReason ? 'Reason for the difference *' : 'Note (optional)'} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
        {unsynced > 0 && <p className="text-xs text-neutral-500">{unsynced} transaction{unsynced === 1 ? '' : 's'} still to sync — the server finalises the close once they arrive.</p>}
        {error && <p className="rounded-xl bg-error-tint px-3 py-2 text-sm text-error">{error}</p>}
      </div>
    </Modal>
  )
}

function CloseSummary({ close, money, onDismiss }) {
  const diff = closingDifference(close.counted, close.figures.expected)
  const server = close.server
  return (
    <div className="w-[420px] shrink-0 rounded-2xl bg-white p-6 shadow-soft" data-testid="close-summary">
      <p className="font-display text-xl font-semibold">Counter closed</p>
      <p className="text-sm text-neutral-500">{formatDateTime(close.at)}</p>
      <dl className="mt-4 space-y-1 text-sm">
        <Figure label="Expected" value={money(close.figures.expected)} />
        <Figure label="Counted" value={money(close.counted)} />
        <Figure label="Difference" value={`${diff.difference > 0 ? '+' : ''}${money(diff.difference)}`} />
      </dl>
      {close.note && <p className="mt-3 text-sm text-neutral-600">“{close.note}”</p>}
      <p className="mt-4 text-xs text-neutral-500">
        {close.result === 'queued'
          ? 'Closed on this till — the server records it when the till syncs.'
          : server?.status === 'closing'
            ? 'Closed — the server finalises it once the offline sales still on their way arrive.'
            : 'Recorded on the server.'}
      </p>
      <Button variant="ghost" size="sm" className="mt-3" onClick={onDismiss}>
        Dismiss
      </Button>
    </div>
  )
}
