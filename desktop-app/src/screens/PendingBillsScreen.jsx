import { useCallback, useEffect, useState } from 'react'
import { HandCoins, Search } from 'lucide-react'
import { posApi } from '../api/posApi'
import { apiErrorMessage } from '../api/client'
import { useRegister } from '../providers/RegisterContext'
import { useSession } from '../providers/SessionContext'
import { useSync } from '../providers/SyncContext'
import { platform } from '../lib/platform'
import { KIND } from '../lib/outbox'
import { amountProblem } from '../lib/register'
import { formatDayLabel, formatMoney } from '../lib/format'
import { TopBar } from '../components/layout/TopBar'
import { Button } from '../components/ui/Button'
import { EmptyState, ErrorBanner, Modal, Segmented, Spinner } from '../components/ui/Feedback'
import { TextField } from '../components/ui/Field'

const CACHE = 'outstanding'

/**
 * Bills not yet paid in full (a part payment, or "pay later"). Money taken
 * here goes into THIS counter session — the day it is collected — not the
 * day the bill was raised. Offline, the till works from the list it last
 * loaded, and takes cash only.
 */
export function PendingBillsScreen() {
  const { settings, paymentMethods } = useSession()
  const { connection, scope } = useSync()
  const register = useRegister()
  const currency = settings?.currency ?? 'PKR'
  const [search, setSearch] = useState('')
  const [state, setState] = useState({ bills: [], loading: true, error: null, cached: false })
  const [collecting, setCollecting] = useState(null)

  const load = useCallback(
    async (term) => {
      setState((s) => ({ ...s, loading: true, error: null }))
      try {
        const bills = await posApi.outstanding(term)
        if (!term) platform.store.set(scope, CACHE, bills)
        setState({ bills, loading: false, error: null, cached: false })
      } catch (error) {
        const cached = !error?.response ? await platform.store.get(scope, CACHE) : null
        if (cached) {
          const t = String(term ?? '').toLowerCase()
          const match = (b) => !t || [b.invoice_number, b.customer?.name, b.customer?.phone].some((v) => String(v ?? '').toLowerCase().includes(t))
          setState({ bills: cached.filter(match), loading: false, error: null, cached: true })
        } else setState({ bills: [], loading: false, error, cached: false })
      }
    },
    [scope],
  )

  useEffect(() => {
    const id = setTimeout(() => load(search.trim()), 300)
    return () => clearTimeout(id)
  }, [search, load, connection])

  /** Offline: what's left on the saved list goes down by what was taken. */
  const afterCollect = async (bill, amount, queued) => {
    if (queued) {
      const cached = (await platform.store.get(scope, CACHE)) ?? []
      const next = cached.map((b) => (b.uuid === bill.uuid ? { ...b, remaining_amount: Math.max(0, b.remaining_amount - amount), paid_amount: b.paid_amount + amount } : b)).filter((b) => b.remaining_amount > 0.004)
      await platform.store.set(scope, CACHE, next)
    }
    setCollecting(null)
    load(search.trim())
  }

  return (
    <div className="flex h-full flex-1 flex-col">
      <TopBar title="Pending bills" subtitle="Bills with money still owed. A payment taken here counts in today's counter session." />
      <div className="scrollbar-thin flex-1 space-y-4 overflow-y-auto px-8 py-6">
        <TextField icon={Search} placeholder="Search by client name, phone or bill number" value={search} onChange={(e) => setSearch(e.target.value)} className="max-w-md" />
        {state.cached && <p className="rounded-xl bg-warning-tint px-4 py-2 text-xs text-warning">Offline — this is the list the till last loaded. Cash payments only until it is back online.</p>}
        {state.error ? (
          <ErrorBanner onRetry={() => load(search.trim())}>Couldn&apos;t load the pending bills. {apiErrorMessage(state.error)}</ErrorBanner>
        ) : state.loading && state.bills.length === 0 ? (
          <Spinner label="Loading…" />
        ) : state.bills.length === 0 ? (
          <EmptyState icon={HandCoins} title="No bills waiting for payment" description={search ? 'Nothing matches that search.' : 'Every bill at this branch is paid.'} />
        ) : (
          <div className="divide-y divide-neutral-100 rounded-2xl bg-white shadow-soft">
            {state.bills.map((bill) => (
              <div key={bill.uuid} className="flex items-center gap-4 px-5 py-3.5">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    {bill.customer?.name ?? '—'} <span className="font-normal text-neutral-500">· {bill.customer?.phone}</span>
                  </p>
                  <p className="text-xs text-neutral-500">
                    {bill.invoice_number} · {formatDayLabel(bill.issue_date)} · total {formatMoney(bill.total, currency)}, paid {formatMoney(bill.paid_amount, currency)}
                  </p>
                </div>
                <p className="text-lg font-bold text-warning">{formatMoney(bill.remaining_amount, currency)}</p>
                <Button size="sm" onClick={() => setCollecting(bill)} disabled={register.needsDayOpen}>
                  Take payment
                </Button>
              </div>
            ))}
          </div>
        )}
        {register.needsDayOpen && <p className="text-xs text-neutral-500">Open the counter (Counter → Day Open) to take payments.</p>}
      </div>
      {collecting && (
        <CollectModal bill={collecting} methods={connection === 'offline' || state.cached ? [{ value: 'cash', label: 'Cash' }] : paymentMethods} currency={currency} onClose={() => setCollecting(null)} onDone={afterCollect} />
      )}
    </div>
  )
}

function CollectModal({ bill, methods, currency, onClose, onDone }) {
  const { submit } = useSync()
  const { transactionFields } = useRegister()
  const [amount, setAmount] = useState(String(bill.remaining_amount))
  const [method, setMethod] = useState('cash')
  const [reference, setReference] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  // One payment = one id: pressing again after a lost reply is the same payment.
  const [clientUuid] = useState(() => globalThis.crypto.randomUUID())

  const save = async () => {
    const problem = amountProblem(amount) ?? (Number(amount) > bill.remaining_amount + 0.004 ? `Only ${formatMoney(bill.remaining_amount, currency)} is left to pay.` : null)
    if (problem) return setError(problem)
    setBusy(true)
    setError(null)
    try {
      const result = await submit({
        client_uuid: clientUuid,
        kind: KIND.collect,
        ...transactionFields(),
        payload: { invoice_uuid: bill.uuid, amount: Number(amount), payment_method: method, payment_reference: reference || undefined },
        meta: { label: `${bill.invoice_number} · ${bill.customer?.name ?? ''}`, offlineEligible: method === 'cash' },
      })
      onDone(bill, Number(amount), result.status === 'queued')
    } catch (err) {
      setError(apiErrorMessage(err, 'The payment could not be recorded.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={`Take payment — ${bill.invoice_number}`}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} isLoading={busy}>
            Take {formatMoney(Number(amount) || 0, currency)}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-neutral-600">
          {bill.customer?.name} owes <strong>{formatMoney(bill.remaining_amount, currency)}</strong> on this bill.
        </p>
        <TextField label="Amount *" type="number" min="0" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <Segmented options={methods.map((m) => ({ value: m.value, label: m.label }))} value={method} onChange={setMethod} />
        {method !== 'cash' && <TextField placeholder="Transaction / approval reference (optional)" value={reference} onChange={(e) => setReference(e.target.value)} />}
        {error && <p className="rounded-xl bg-error-tint px-3 py-2 text-sm text-error">{error}</p>}
      </div>
    </Modal>
  )
}
