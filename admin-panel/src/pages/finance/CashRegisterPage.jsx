import { useEffect, useMemo, useState } from 'react'
import { Eye, RotateCcw } from 'lucide-react'
import { Alert, Badge, Button, Card, EmptyState, Pagination, Select, SkeletonTable, Spinner, Table, Tabs, Textarea } from '@/components/ui'
import { Drawer } from '@/components/ui/Drawer'
import { useCashCollections, useCashSession, useCashSessionsList, useReopenCashSession } from '@/hooks/useCashSessions'
import { useBranchFocus } from '@/hooks/useBranches'
import { useUrlFilter } from '@/hooks/useUrlFilter'
import { useToast } from '@/hooks/useToast'
import { BranchBadge } from '@/components/branches/BranchBadge'
import { formatCurrencyPrecise, formatDate, formatDateTime } from '@/utils/format'

const PER_PAGE = 20
const STATUS_OPTIONS = [
  { value: '', label: 'All sessions' },
  { value: 'open', label: 'Open' },
  { value: 'closing', label: 'Closed — waiting for offline sales' },
  { value: 'closed', label: 'Closed' },
]
const STATUS_BADGE = { open: 'info', closing: 'warning', closed: 'default' }
const EVENT_LABELS = {
  opened: 'Day Open',
  closed: 'Counter Close',
  close_pending: 'Closed on the till — waiting for offline sales',
  finalized: 'Close finalised (offline sales arrived)',
  reopened: 'Reopened',
  late_transaction_refused: 'Refused a transaction after the close',
}
const SECTIONS = [
  { value: 'sessions', label: 'Counter sessions' },
  { value: 'collections', label: 'Collections report' },
]

const today = () => new Date().toLocaleDateString('en-CA')

/** A shortage in red, an overage in amber, exact in green. */
function Difference({ value }) {
  if (value === null || value === undefined) return <span className="text-gray-400">—</span>
  const n = Number(value)
  const tone = n < 0 ? 'text-red-600' : n > 0 ? 'text-amber-600' : 'text-green-700'
  return <span className={`font-semibold ${tone}`}>{n > 0 ? '+' : ''}{formatCurrencyPrecise(n)}</span>
}

/**
 * Finance → Counters: every till's Day Open → Counter Close session, what
 * each drawer was expected to hold and what was counted (shortages and
 * overages with the cashier's reason), the full history of each session,
 * reopening a closed one with a reason, and a collections report — money
 * by the day it was collected, by cashier, by branch and by method, with
 * earlier bills recovered and refunds.
 */
export function CashRegisterPage() {
  const [section, setSection] = useUrlFilter('section')
  const active = section === 'collections' ? 'collections' : 'sessions'

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Counters</h1>
        <p className="mt-1 text-sm text-gray-500">Day Open to Counter Close at every till — expected cash, counted cash, and the difference.</p>
      </div>
      <Tabs tabs={SECTIONS} active={active} onChange={setSection} />
      {active === 'sessions' ? <SessionsList /> : <CollectionsReport />}
    </div>
  )
}

function SessionsList() {
  const [page, setPage] = useState(1)
  const [status, setStatus] = useUrlFilter('status')
  const [dateFrom, setDateFrom] = useUrlFilter('date_from')
  const [dateTo, setDateTo] = useUrlFilter('date_to')
  const [viewing, setViewing] = useState(null)
  const { showBranchColumn } = useBranchFocus()

  useEffect(() => setPage(1), [status, dateFrom, dateTo])

  const params = useMemo(() => ({ page, per_page: PER_PAGE, status: status || undefined, date_from: dateFrom || undefined, date_to: dateTo || undefined }), [page, status, dateFrom, dateTo])
  const query = useCashSessionsList(params)
  const sessions = query.data?.data ?? []
  const meta = query.data?.meta

  return (
    <Card>
      <Card.Body className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <Select options={STATUS_OPTIONS} value={status} onChange={(e) => setStatus(e.target.value)} className="sm:max-w-[16rem]" />
          <input type="date" aria-label="From date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="h-10 rounded-lg border border-gray-300 px-3 text-sm" />
          <input type="date" aria-label="To date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="h-10 rounded-lg border border-gray-300 px-3 text-sm" />
        </div>

        {query.isLoading ? (
          <SkeletonTable rows={8} columns={7} />
        ) : sessions.length === 0 ? (
          <EmptyState title="No counter sessions" description="A session starts when a till does its Day Open." />
        ) : (
          <Table>
            <Table.Head>
              <Table.Row>
                <Table.HeaderCell>Counter</Table.HeaderCell>
                {showBranchColumn && <Table.HeaderCell>Branch</Table.HeaderCell>}
                <Table.HeaderCell>Day</Table.HeaderCell>
                <Table.HeaderCell>Opened</Table.HeaderCell>
                <Table.HeaderCell>Status</Table.HeaderCell>
                <Table.HeaderCell>Expected</Table.HeaderCell>
                <Table.HeaderCell>Counted</Table.HeaderCell>
                <Table.HeaderCell>Difference</Table.HeaderCell>
                <Table.HeaderCell className="text-right">Actions</Table.HeaderCell>
              </Table.Row>
            </Table.Head>
            <Table.Body>
              {sessions.map((s) => (
                <Table.Row key={s.uuid}>
                  <Table.Cell className="font-medium">{s.counter?.name ?? '—'}</Table.Cell>
                  {showBranchColumn && <Table.Cell><BranchBadge branch={s.branch} /></Table.Cell>}
                  <Table.Cell>{formatDate(s.business_date)}</Table.Cell>
                  <Table.Cell>
                    <p>{s.opened_by ?? '—'}</p>
                    <p className="text-xs text-gray-400">{formatDateTime(s.opened_at)} · float {formatCurrencyPrecise(s.opening_cash)}</p>
                  </Table.Cell>
                  <Table.Cell>
                    <Badge variant={STATUS_BADGE[s.status]}>{s.status_label}</Badge>
                    {s.reopen_count > 0 && <p className="mt-1 text-xs text-gray-400">Reopened {s.reopen_count}×</p>}
                  </Table.Cell>
                  <Table.Cell>{s.expected_cash !== null ? formatCurrencyPrecise(s.expected_cash) : '—'}</Table.Cell>
                  <Table.Cell>{s.counted_cash !== null ? formatCurrencyPrecise(s.counted_cash) : '—'}</Table.Cell>
                  <Table.Cell><Difference value={s.difference} /></Table.Cell>
                  <Table.Cell>
                    <div className="flex justify-end">
                      <button type="button" onClick={() => setViewing(s.uuid)} className="rounded-md p-2 text-gray-500 hover:bg-gray-100" aria-label={`View ${s.counter?.name ?? 'session'}`} title="View">
                        <Eye size={16} />
                      </button>
                    </div>
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        )}

        {meta && meta.last_page > 1 && <Pagination currentPage={meta.current_page} totalPages={meta.last_page} onPageChange={setPage} />}
      </Card.Body>
      <SessionDrawer uuid={viewing} onClose={() => setViewing(null)} />
    </Card>
  )
}

function SessionDrawer({ uuid, onClose }) {
  const { data, isLoading } = useCashSession(uuid)
  const reopen = useReopenCashSession()
  const toast = useToast()
  const [reason, setReason] = useState('')
  const [asking, setAsking] = useState(false)
  const s = data?.session
  const f = s?.figures

  const submitReopen = () => {
    reopen.mutate(
      { uuid, reason: reason.trim() },
      {
        onSuccess: () => {
          toast.success('Session reopened', 'The till can take payments into it again.')
          setAsking(false)
          setReason('')
        },
        onError: (error) => toast.error('Could not reopen', error.response?.data?.errors ? Object.values(error.response.data.errors)[0]?.[0] : error.response?.data?.message),
      },
    )
  }

  return (
    <Drawer isOpen={Boolean(uuid)} onClose={onClose} size="lg" title={s ? `${s.counter?.name ?? 'Counter'} — ${formatDate(s.business_date)}` : 'Counter session'}>
      {isLoading || !s ? (
        <Spinner />
      ) : (
        <div className="space-y-6 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={STATUS_BADGE[s.status]}>{s.status_label}</Badge>
            <span className="text-gray-500">Opened by {s.opened_by ?? '—'} · {formatDateTime(s.opened_at)}</span>
            {s.closed_at && <span className="text-gray-500">· closed by {s.closed_by ?? '—'} · {formatDateTime(s.closed_at)}</span>}
          </div>

          {s.status === 'closing' && <Alert variant="warning">The till closed this counter with {s.awaiting_transactions} offline transaction(s) still on their way. It becomes final when they sync; anything else sent to it is refused.</Alert>}
          {s.opening_note && <p className="text-gray-600">Opening note: “{s.opening_note}”</p>}

          {f && (
            <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 rounded-xl border border-gray-100 p-4">
              <Row label="Opening cash" value={formatCurrencyPrecise(f.opening_cash)} />
              <Row label="Bills raised" value={`${f.billed_count} · ${formatCurrencyPrecise(f.billed_total)}`} />
              {(f.collected ?? []).map((m) => (
                <Row key={m.method} label={`Collected — ${m.label}`} value={formatCurrencyPrecise(m.amount)} />
              ))}
              <Row label="Earlier bills recovered" value={`${f.recoveries_count} · ${formatCurrencyPrecise(f.recoveries_total)}`} />
              <Row label="Left unpaid" value={formatCurrencyPrecise(f.outstanding_total)} />
              <Row label="Cash in" value={`+ ${formatCurrencyPrecise(f.cash_in)}`} />
              <Row label="Cash refunded" value={`− ${formatCurrencyPrecise(f.cash_refunded)}`} />
              <Row label="Cash out" value={`− ${formatCurrencyPrecise(f.cash_out)}`} />
              <Row label="Petty-cash expenses" value={`− ${formatCurrencyPrecise(f.expenses)}`} />
              <Row label="Expected in the drawer" value={formatCurrencyPrecise(f.expected_cash)} strong />
              {s.counted_cash !== null && <Row label="Counted" value={formatCurrencyPrecise(s.counted_cash)} strong />}
              {s.difference !== null && <Row label="Difference" value={<Difference value={s.difference} />} strong />}
              {f.till_expected_cash !== null && f.till_expected_cash !== undefined && Number(f.till_expected_cash) !== Number(f.expected_cash) && (
                <Row label="The till expected" value={formatCurrencyPrecise(f.till_expected_cash)} />
              )}
            </div>
          )}
          {s.closing_note && <p className="text-gray-700">Closing reason: “{s.closing_note}”</p>}

          <Section title="Cash in / out">
            {data.movements.length === 0 ? (
              <p className="text-gray-400">None.</p>
            ) : (
              data.movements.map((m) => (
                <Line key={m.uuid} left={`${m.type_label ?? m.type} — ${m.reason}`} sub={`${formatDateTime(m.occurred_at)}${m.created_by ? ` · ${m.created_by}` : ''}`} right={`${m.type === 'cash_in' ? '+' : '−'} ${formatCurrencyPrecise(m.amount)}`} />
              ))
            )}
          </Section>

          <Section title={`Payments taken (${data.payments.length})`}>
            {data.payments.length === 0 ? (
              <p className="text-gray-400">None.</p>
            ) : (
              data.payments.map((p) => (
                <Line
                  key={p.uuid}
                  left={`${p.invoice?.invoice_number ?? '—'} · ${p.method_label}`}
                  sub={`${formatDateTime(p.received_at ?? p.paid_at)}${p.status === 'refunded' ? ' · refunded' : ''}`}
                  right={formatCurrencyPrecise(p.amount)}
                />
              ))
            )}
          </Section>

          {data.refunds.length > 0 && (
            <Section title="Refunds paid from this drawer">
              {data.refunds.map((p) => (
                <Line key={p.uuid} left={`${p.invoice?.invoice_number ?? '—'} · ${p.method_label}`} sub={formatDateTime(p.refunded_at)} right={`− ${formatCurrencyPrecise(p.amount)}`} />
              ))}
            </Section>
          )}

          <Section title="History">
            {data.events.map((e, i) => (
              <Line
                key={`${e.type}-${i}`}
                left={EVENT_LABELS[e.type] ?? e.type}
                sub={`${formatDateTime(e.at)}${e.user ? ` · ${e.user}` : ''}${e.data?.reason ? ` · “${e.data.reason}”` : ''}${e.data?.difference !== undefined ? ` · difference ${formatCurrencyPrecise(e.data.difference)}` : ''}`}
              />
            ))}
          </Section>

          {s.status === 'closed' &&
            (asking ? (
              <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-4">
                <Textarea label="Why reopen it? (required — kept in its history)" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
                <div className="flex justify-end gap-2">
                  <Button variant="outline" size="sm" onClick={() => setAsking(false)}>Cancel</Button>
                  <Button size="sm" onClick={submitReopen} isLoading={reopen.isPending} disabled={reason.trim().length < 3}>Reopen session</Button>
                </div>
              </div>
            ) : (
              <Button variant="outline" leadingIcon={RotateCcw} onClick={() => setAsking(true)}>Reopen…</Button>
            ))}
        </div>
      )}
    </Drawer>
  )
}

function Row({ label, value, strong = false }) {
  return (
    <div className={`flex justify-between gap-3 py-0.5 ${strong ? 'font-semibold text-gray-900' : 'text-gray-600'}`}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  )
}

function Section({ title, children }) {
  return (
    <div>
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">{title}</p>
      <div className="divide-y divide-gray-100 rounded-xl border border-gray-100">{children}</div>
    </div>
  )
}

function Line({ left, sub, right }) {
  return (
    <div className="flex items-center justify-between gap-3 px-3 py-2">
      <div className="min-w-0">
        <p className="truncate text-gray-800">{left}</p>
        {sub && <p className="text-xs text-gray-400">{sub}</p>}
      </div>
      {right && <span className="shrink-0 font-medium">{right}</span>}
    </div>
  )
}

function CollectionsReport() {
  const [from, setFrom] = useUrlFilter('from')
  const [to, setTo] = useUrlFilter('to')
  const params = useMemo(() => ({ from: from || today(), to: to || from || today() }), [from, to])
  const { data, isLoading, isError } = useCashCollections(params)

  return (
    <div className="space-y-4">
      <Card>
        <Card.Body className="flex flex-wrap items-center gap-3">
          <span className="text-sm text-gray-600">Money collected from</span>
          <input type="date" aria-label="From date" value={params.from} onChange={(e) => setFrom(e.target.value)} className="h-10 rounded-lg border border-gray-300 px-3 text-sm" />
          <span className="text-sm text-gray-600">to</span>
          <input type="date" aria-label="To date" value={params.to} onChange={(e) => setTo(e.target.value)} className="h-10 rounded-lg border border-gray-300 px-3 text-sm" />
          <span className="text-xs text-gray-400">By the day the money was taken — not the day the bill was raised.</span>
        </Card.Body>
      </Card>

      {isLoading ? (
        <SkeletonTable rows={6} columns={4} />
      ) : isError || !data ? (
        <Alert variant="danger">The report could not be loaded.</Alert>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Collected" value={formatCurrencyPrecise(data.collected_total)} />
            <Stat label="Earlier bills recovered" value={formatCurrencyPrecise(data.recoveries.total)} sub={`${data.recoveries.count} payment(s)`} />
            <Stat label="Refunded" value={formatCurrencyPrecise(data.refunded_total)} />
            <Stat
              label="Counter differences"
              value={<span><span className="text-red-600">{formatCurrencyPrecise(data.sessions.shortage_total)}</span> / <span className="text-amber-600">+{formatCurrencyPrecise(data.sessions.overage_total)}</span></span>}
              sub={`${data.sessions.closed} closed · ${data.sessions.closing} waiting · ${data.sessions.open} open`}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <ReportTable
              title="By payment method"
              head={['Method', 'Payments', 'Collected', 'Refunded']}
              rows={data.by_method.map((m) => [m.label, m.count, formatCurrencyPrecise(m.amount), formatCurrencyPrecise(m.refunded)])}
            />
            <ReportTable
              title="By cashier (the login that took the money)"
              head={['Cashier', 'Payments', 'Collected', 'Of which cash']}
              rows={data.by_cashier.map((c) => [c.cashier, c.count, formatCurrencyPrecise(c.total), formatCurrencyPrecise(c.by_method?.cash ?? 0)])}
            />
            <ReportTable
              title="By branch"
              head={['Branch', 'Payments', 'Collected', 'Of which cash']}
              rows={data.by_branch.map((b) => [b.branch, b.count, formatCurrencyPrecise(b.total), formatCurrencyPrecise(b.cash)])}
            />
          </div>
        </>
      )}
    </div>
  )
}

function Stat({ label, value, sub }) {
  return (
    <Card>
      <Card.Body>
        <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">{label}</p>
        <p className="mt-1 text-xl font-semibold text-gray-900">{value}</p>
        {sub && <p className="mt-0.5 text-xs text-gray-400">{sub}</p>}
      </Card.Body>
    </Card>
  )
}

function ReportTable({ title, head, rows }) {
  return (
    <Card>
      <Card.Body>
        <p className="mb-3 font-semibold text-gray-900">{title}</p>
        {rows.length === 0 ? (
          <p className="text-sm text-gray-400">Nothing collected in this period.</p>
        ) : (
          <Table>
            <Table.Head>
              <Table.Row>
                {head.map((h) => (
                  <Table.HeaderCell key={h}>{h}</Table.HeaderCell>
                ))}
              </Table.Row>
            </Table.Head>
            <Table.Body>
              {rows.map((r, i) => (
                <Table.Row key={i}>
                  {r.map((cell, j) => (
                    <Table.Cell key={j}>{cell}</Table.Cell>
                  ))}
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        )}
      </Card.Body>
    </Card>
  )
}
