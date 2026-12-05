import { useState } from 'react'
import { Undo2 } from 'lucide-react'
import { Button, Input, Select } from '@/components/ui'
import { useClinicMutation } from '@/hooks/useClinic'
import { useToast } from '@/hooks/useToast'
import { clinicApi } from '@/services/api/clinic'
import { formatCurrencyPrecise } from '@/utils/format'

const CONDITIONS = [
  { value: 'resalable', label: 'Unopened: back on the shelf' },
  { value: 'opened', label: 'Opened: not resold' },
  { value: 'damaged', label: 'Damaged: not resold' },
  { value: 'expired', label: 'Expired: not resold' },
]
const METHODS = [{ value: 'cash', label: 'Cash' }, { value: 'card', label: 'Card' }, { value: 'bank_transfer', label: 'Bank transfer' }, { value: 'online', label: 'Online' }]

/**
 * Medicines or products a patient brings back from a bill: how many of each line (in the pack it was sold
 * in) and in what condition. Only unopened stock goes back on the shelf, into the batch it came from. The
 * value comes back as a refund up to what was paid; the rest only lowers what is owed.
 */
export function SaleReturnForm({ invoice }) {
  const toast = useToast()
  const lines = invoice.items.filter((i) => i.kind === 'product' && i.quantity - (i.returned_quantity ?? 0) > 0)
  const [open, setOpen] = useState(false)
  const [rows, setRows] = useState({})
  const [reason, setReason] = useState('')
  const [method, setMethod] = useState('cash')
  const [key] = useState(() => (crypto.randomUUID ? crypto.randomUUID() : `sr-${Date.now()}`))
  const save = useClinicMutation((v) => clinicApi.returnSale(invoice.uuid, v))
  if (lines.length === 0) return null

  const set = (id, patch) => setRows((r) => ({ ...r, [id]: { quantity: '', condition: 'resalable', ...r[id], ...patch } }))
  const chosen = Object.entries(rows).filter(([, r]) => Number(r.quantity) > 0)
  const submit = (e) => {
    e.preventDefault()
    save.mutate(
      { idempotency_key: key, reason, method, items: chosen.map(([id, r]) => ({ invoice_item_id: Number(id), quantity: Number(r.quantity), condition: r.condition })) },
      {
        onSuccess: (res) => {
          toast.success(`Return ${res.return.number}: ${formatCurrencyPrecise(res.return.total)}${Number(res.return.refunded) > 0 ? `, ${formatCurrencyPrecise(res.return.refunded)} refunded` : ''}`)
          setOpen(false)
          setRows({})
          setReason('')
        },
        onError: (err) => toast.error('Not saved', Object.values(err.response?.data?.errors ?? {})[0]?.[0] ?? err.response?.data?.message ?? 'Please try again.'),
      },
    )
  }

  if (!open) {
    return (
      <Button variant="ghost" leadingIcon={Undo2} onClick={() => setOpen(true)}>
        Return medicines or products…
      </Button>
    )
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/60 p-4">
      <p className="text-sm text-gray-700">How many of each come back, and in what condition. Only unopened stock goes back on the shelf.</p>
      {lines.map((i) => {
        const left = i.quantity - (i.returned_quantity ?? 0)
        return (
          <div key={i.id} className="grid grid-cols-1 gap-2 rounded-lg bg-white p-3 sm:grid-cols-[1fr_7rem_14rem]">
            <div className="text-sm">
              <p className="font-medium text-gray-900">{i.description}</p>
              <p className="text-xs text-gray-500">
                Sold {i.quantity} {i.unit_name ?? ''} at {formatCurrencyPrecise(i.unit_price)}
                {i.returned_quantity > 0 ? `, ${i.returned_quantity} back already` : ''}
              </p>
            </div>
            <Input label="Back" type="number" min="0" max={left} placeholder={`≤ ${left}`} value={rows[i.id]?.quantity ?? ''} onChange={(e) => set(i.id, { quantity: e.target.value })} />
            <Select label="Condition" value={rows[i.id]?.condition ?? 'resalable'} onChange={(e) => set(i.id, { condition: e.target.value })} options={CONDITIONS} />
          </div>
        )
      })}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Input label="Reason *" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Doctor changed the medicine" />
        <Select label="Refund by" value={method} onChange={(e) => setMethod(e.target.value)} options={METHODS} />
      </div>
      <div className="flex gap-2">
        <Button type="button" variant="outline" onClick={() => setOpen(false)}>Back</Button>
        <Button type="submit" isLoading={save.isPending} disabled={chosen.length === 0 || reason.trim().length < 3}>
          Record the return
        </Button>
      </div>
    </form>
  )
}
