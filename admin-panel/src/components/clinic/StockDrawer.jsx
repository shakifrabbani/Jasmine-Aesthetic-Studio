import { useState } from 'react'
import { Badge, Button, Drawer, Input, Select } from '@/components/ui'
import { useClinicMutation, useClinicQuery } from '@/hooks/useClinic'
import { useToast } from '@/hooks/useToast'
import { clinicApi } from '@/services/api/clinic'
import { formatCurrency, formatDate, formatDateTime } from '@/utils/format'
import { words } from '@/utils/words'

const TYPES = [
  { value: 'opening', label: 'Opening stock (in)', sign: 1, batch: 'new' },
  { value: 'restock', label: 'Restock without a purchase (in)', sign: 1, batch: 'new' },
  { value: 'adjustment', label: 'Count correction (+ or −)', sign: 0, batch: 'any' },
  { value: 'damaged', label: 'Damaged (out)', sign: -1, batch: 'any' },
  { value: 'expired', label: 'Expired write-off (out)', sign: -1, batch: 'expired' },
]

/**
 * An item's stock, batch by batch (each with its expiry and what is left), and its history. Those who
 * manage stock add or take off stock here, always into or out of a batch: by the base unit or a pack.
 * Stock bought from a supplier comes in through Purchases instead, with its batch and invoice.
 */
export function StockDrawer({ product, mayManage, onClose }) {
  const toast = useToast()
  const blank = { type: 'adjustment', change: '', note: '', unit_cost: '', unit_uuid: '', batch_uuid: '', batch_number: '', expires_on: '' }
  const [values, setValues] = useState(blank)
  const [error, setError] = useState(null)
  const history = useClinicQuery('stock-history', () => clinicApi.stockHistory(product.uuid), { params: product.uuid })
  const save = useClinicMutation((v) => clinicApi.stock(product.uuid, v))
  const type = TYPES.find((t) => t.value === values.type)
  const base = product.base_unit ?? 'unit'
  const pack = (product.units ?? []).find((u) => u.uuid === values.unit_uuid)
  const batches = product.batches ?? []
  const choosable = batches.filter((b) => (type.batch === 'expired' ? b.is_expired : true))
  const set = (patch) => setValues((v) => ({ ...v, ...patch }))

  const submit = (e) => {
    e.preventDefault()
    const amount = Math.abs(Number(values.change))
    const change = type.sign === 0 ? Number(values.change) : type.sign * amount
    save.mutate(
      {
        type: values.type,
        change,
        note: values.note || null,
        unit_uuid: values.unit_uuid || null,
        batch_uuid: values.batch_uuid || null,
        ...(change > 0 && !values.batch_uuid ? { batch_number: values.batch_number || null, expires_on: values.expires_on || null, unit_cost: values.unit_cost === '' ? null : Number(values.unit_cost) } : {}),
      },
      {
        onSuccess: () => {
          toast.success('Stock updated')
          setValues(blank)
          setError(null)
        },
        onError: (err) => setError(Object.values(err.response?.data?.errors ?? {})[0]?.[0] ?? err.response?.data?.message ?? 'Please try again.'),
      },
    )
  }

  const goingIn = type.sign === 1 || (type.sign === 0 && Number(values.change) > 0)

  return (
    <Drawer isOpen onClose={onClose} size="lg" title={`Stock — ${product.name}${product.strength ? ` ${product.strength}` : ''}`}>
      <div className="grid grid-cols-3 gap-3">
        <Figure label={`In stock (${base}s)`} value={product.stock_quantity} />
        <Figure label="Can be sold" value={product.sellable_quantity ?? product.stock_quantity} />
        <Figure label="Expired" value={product.expired_quantity ?? 0} danger={product.expired_quantity > 0} />
      </div>

      <h3 className="mt-6 text-sm font-semibold text-gray-900">Batches</h3>
      <p className="text-xs text-gray-500">Sold first expiry, first out. An expired batch is never sold.</p>
      <div className="mt-2 overflow-hidden rounded-lg border border-gray-200">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
            <tr>
              <th className="px-3 py-2">Batch</th>
              <th className="px-3 py-2">Expires</th>
              <th className="px-3 py-2 text-right">Left</th>
              {mayManage && <th className="px-3 py-2 text-right">Cost / {base}</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {batches.map((b) => (
              <tr key={b.uuid}>
                <td className="px-3 py-2">
                  <span className="font-medium text-gray-900">{b.batch_number}</span>
                  {b.supplier && <span className="block text-xs text-gray-500">{b.supplier}</span>}
                </td>
                <td className="px-3 py-2">{b.expires_on ? b.is_expired ? <Badge variant="danger">Expired {formatDate(b.expires_on)}</Badge> : formatDate(b.expires_on) : '—'}</td>
                <td className="px-3 py-2 text-right tabular-nums">{b.quantity}</td>
                {mayManage && <td className="px-3 py-2 text-right tabular-nums">{b.cost_per_base != null ? formatCurrency(b.cost_per_base) : '—'}</td>}
              </tr>
            ))}
            {batches.length === 0 && (
              <tr>
                <td colSpan={4} className="px-3 py-3 text-sm text-gray-500">No stock. Receive it through Purchases, or add opening stock below.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {mayManage && (
        <form onSubmit={submit} className="mt-5 grid grid-cols-1 gap-3 rounded-xl border border-gray-200 p-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Select label="Change" value={values.type} onChange={(e) => set({ type: e.target.value, batch_uuid: '' })} options={TYPES.map(({ value, label }) => ({ value, label }))} />
          </div>
          <Input
            label={type.sign === 0 ? 'Quantity (use − to take off)' : 'Quantity'}
            type="number"
            value={values.change}
            onChange={(e) => set({ change: e.target.value })}
            helperText={pack && Number(values.change) ? `= ${Math.abs(Number(values.change)) * pack.base_quantity} ${base}s` : undefined}
          />
          <Select label="In" value={values.unit_uuid} onChange={(e) => set({ unit_uuid: e.target.value })} options={[{ value: '', label: `${base}s` }, ...(product.units ?? []).map((u) => ({ value: u.uuid, label: `${u.name}s (of ${u.base_quantity})` }))]} />
          <div className="sm:col-span-2">
            <Select
              label={goingIn ? 'Into batch' : 'From batch'}
              value={values.batch_uuid}
              onChange={(e) => set({ batch_uuid: e.target.value })}
              options={[
                { value: '', label: goingIn ? 'A new batch' : type.batch === 'expired' ? 'Expired batches, oldest first' : 'First expiry first (automatic)' },
                ...choosable.map((b) => ({ value: b.uuid, label: `${b.batch_number} · ${b.quantity} left${b.expires_on ? ` · exp. ${formatDate(b.expires_on)}` : ''}${b.is_expired ? ' (expired)' : ''}` })),
              ]}
            />
          </div>
          {goingIn && !values.batch_uuid && (
            <>
              <Input label="Batch number" value={values.batch_number} onChange={(e) => set({ batch_number: e.target.value })} />
              <Input label="Expiry" type="date" value={values.expires_on} onChange={(e) => set({ expires_on: e.target.value })} />
              <Input
                label={`Cost of one ${pack ? pack.name : base} (PKR)`}
                type="number"
                min="0"
                step="0.01"
                value={values.unit_cost}
                onChange={(e) => set({ unit_cost: e.target.value })}
                helperText="Optional. It becomes the cost price."
              />
            </>
          )}
          <div className="sm:col-span-2">
            <Input label={values.type === 'opening' || values.type === 'restock' ? 'Note' : 'Reason *'} value={values.note} onChange={(e) => set({ note: e.target.value })} />
          </div>
          {error && <p className="text-sm text-red-600 sm:col-span-2">{error}</p>}
          <Button type="submit" className="sm:col-span-2" isLoading={save.isPending} disabled={!Number(values.change)}>
            Update stock
          </Button>
        </form>
      )}

      <h3 className="mt-6 text-sm font-semibold text-gray-900">History</h3>
      <ul className="mt-2 divide-y divide-gray-100">
        {(history.data ?? []).map((m, i) => (
          <li key={i} className="flex items-center justify-between gap-3 py-2.5 text-sm">
            <span>
              <span className="font-medium text-gray-900">{words(m.type)}</span>
              {m.batch_number && <span className="text-gray-500"> · batch {m.batch_number}</span>}
              <span className="block text-xs text-gray-500">
                {[
                  m.unit_quantity && m.unit_name && m.unit_name !== base ? `${m.unit_quantity} ${m.unit_name}` : null,
                  m.invoice,
                  m.note,
                  m.unit_cost != null && `${formatCurrency(m.unit_cost)} per ${base}`,
                  m.user,
                  formatDateTime(m.created_at),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </span>
            <span className="text-right">
              <span className={m.change < 0 ? 'block font-semibold text-red-600' : 'block font-semibold text-green-700'}>{m.change > 0 ? `+${m.change}` : m.change}</span>
              <span className="text-xs text-gray-400">→ {m.balance}</span>
            </span>
          </li>
        ))}
        {history.data?.length === 0 && <li className="py-3 text-sm text-gray-500">No stock changes yet.</li>}
      </ul>
    </Drawer>
  )
}

function Figure({ label, value, danger }) {
  return (
    <div className="rounded-lg border border-gray-200 p-3">
      <p className="text-xs text-gray-500">{label}</p>
      <p className={`mt-0.5 text-2xl font-semibold tabular-nums ${danger ? 'text-red-600' : 'text-primary'}`}>{value}</p>
    </div>
  )
}
