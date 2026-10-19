import { useState } from 'react'
import { AlertTriangle, CheckCircle2, CloudOff, Loader2, RefreshCw, UploadCloud, Wifi } from 'lucide-react'
import { useSync } from '../../providers/SyncContext'
import { useSession } from '../../providers/SessionContext'
import { formatDateTime, formatMoney } from '../../lib/format'
import { KIND } from '../../lib/outbox'
import { Button } from '../ui/Button'
import { Badge, Modal } from '../ui/Feedback'

const PILL = {
  online: { label: 'Online', icon: Wifi, className: 'bg-success-tint text-success' },
  offline: { label: 'Offline', icon: CloudOff, className: 'bg-error-tint text-error' },
  pending: { label: 'Pending sync', icon: UploadCloud, className: 'bg-warning-tint text-warning' },
  syncing: { label: 'Syncing', icon: Loader2, className: 'bg-blue-50 text-blue-700', spin: true },
  failed: { label: 'Sync failed', icon: AlertTriangle, className: 'bg-error-tint text-error' },
}

const KIND_LABEL = { [KIND.open]: 'Day Open', [KIND.checkout]: 'Sale', [KIND.collect]: 'Bill payment', [KIND.movement]: 'Cash in / out', [KIND.close]: 'Counter Close' }
const STATUS_TONE = { pending: 'amber', synced: 'green', rejected: 'red', blocked: 'red', dismissed: 'neutral' }
const STATUS_LABEL = { pending: 'Waiting to sync', synced: 'Synced', rejected: 'Requires reconciliation', blocked: 'Requires reconciliation', dismissed: 'Not recorded' }

/**
 * The till's connection and sync state, always in the top bar: Online /
 * Offline / Pending sync / Syncing / Sync failed — plus "Requires
 * reconciliation" when the server refused something. Opens the list of
 * what's waiting and why.
 */
export function SyncStatus() {
  const { status } = useSync()
  const [open, setOpen] = useState(false)
  const pill = PILL[status.state]
  const Icon = pill.icon

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${pill.className}`} data-sync-state={status.state}>
        <Icon size={14} className={pill.spin ? 'animate-spin' : ''} />
        {pill.label}
        {status.pending > 0 && <span className="rounded-full bg-white/70 px-1.5">{status.pending}</span>}
      </button>
      {status.needsReconciliation > 0 && (
        <button type="button" onClick={() => setOpen(true)} className="flex items-center gap-1.5 rounded-full bg-error px-3 py-1.5 text-xs font-semibold text-white">
          <AlertTriangle size={14} /> Requires reconciliation · {status.needsReconciliation}
        </button>
      )}
      {open && <SyncPanel onClose={() => setOpen(false)} />}
    </>
  )
}

function SyncPanel({ onClose }) {
  const { rows, status, connection, syncNow, retry, markReconciled } = useSync()
  const { settings, verifiedAt, authHours } = useSession()
  const currency = settings?.currency ?? 'PKR'
  const [busy, setBusy] = useState(false)
  // Newest first; synced ones only from today, to keep the list short.
  const today = new Date().toDateString()
  const shown = [...rows].reverse().filter((r) => r.status !== 'synced' || new Date(r.synced_at).toDateString() === today)
  const lockAt = verifiedAt ? new Date(Date.parse(verifiedAt) + authHours * 3600_000) : null

  const sync = async () => {
    setBusy(true)
    try {
      await syncNow()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Sync status"
      width="max-w-2xl"
      footer={
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-neutral-500">
            {connection === 'offline' ? 'No connection — everything is kept on this till and sent when it is back.' : `${status.pending} waiting · ${status.needsReconciliation} to reconcile`}
            {lockAt && connection === 'offline' && <span className="block">Works offline until {formatDateTime(lockAt)}.</span>}
          </p>
          <Button icon={RefreshCw} onClick={sync} isLoading={busy} disabled={connection === 'offline'}>
            Sync now
          </Button>
        </div>
      }
    >
      {shown.length === 0 ? (
        <p className="flex items-center gap-2 py-8 text-sm text-neutral-500">
          <CheckCircle2 size={18} className="text-success" /> Nothing waiting — everything this till took is on the server.
        </p>
      ) : (
        <ul className="divide-y divide-neutral-100">
          {shown.map((row) => (
            <li key={row.id} className="flex items-start gap-3 py-3" data-outbox-status={row.status}>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                  {KIND_LABEL[row.kind] ?? row.kind}
                  <Badge tone={STATUS_TONE[row.status]}>{STATUS_LABEL[row.status]}</Badge>
                  {row.meta?.reconciledAt && <Badge>Handed to admin</Badge>}
                </p>
                <p className="truncate text-xs text-neutral-500">
                  {formatDateTime(row.recorded_at)}
                  {row.meta?.label ? ` · ${row.meta.label}` : ''}
                  {row.meta?.total != null ? ` · ${formatMoney(row.meta.total, currency)}` : row.payload?.amount != null ? ` · ${formatMoney(row.payload.amount, currency)}` : ''}
                  {row.response?.invoice?.invoice_number ? ` · ${row.response.invoice.invoice_number}` : ''}
                </p>
                {row.last_error?.message && row.status !== 'synced' && <p className="mt-0.5 text-xs text-error">{row.last_error.message}</p>}
              </div>
              {(row.status === 'rejected' || row.status === 'blocked') && (
                <div className="flex shrink-0 gap-1.5">
                  <Button size="sm" variant="outline" onClick={() => retry(row)} disabled={connection === 'offline'}>
                    Send again
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => window.confirm('Mark as handed to an admin? It stays on this till; the admin enters or corrects it in the admin panel.') && markReconciled(row)}
                  >
                    Handed to admin
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </Modal>
  )
}
