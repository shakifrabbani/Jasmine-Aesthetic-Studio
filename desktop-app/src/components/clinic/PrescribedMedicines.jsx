import { useEffect, useState } from 'react'
import { Check, Pill, Plus } from 'lucide-react'
import { clinicApi } from '../../api/clinicApi'
import { formatMoney } from '../../lib/format'

/** Why a prescribed medicine can't go on the bill, or null when it can. */
function blocked(item) {
  if (!item.product) return 'Not from our pharmacy'
  if (item.product.is_expired) return 'Expired: restock first'
  if (Number(item.product.stock_quantity) < 1) return 'Out of stock'
  return null
}

/**
 * The medicines the doctor prescribed this patient (in the admin panel's
 * consultation) that haven't all been given: how many are left, how to take
 * them, and an Add that puts them on the bill against that prescription.
 * Billing them counts them as given and takes them off the shelf.
 */
export function PrescribedMedicines({ patient, lines, onAdd }) {
  const [state, setState] = useState({ uuid: null, rows: [], failed: false })

  useEffect(() => {
    let cancelled = false
    clinicApi
      .medicinesDue(patient.uuid)
      .then((rows) => !cancelled && setState({ uuid: patient.uuid, rows: rows ?? [], failed: false }))
      .catch(() => !cancelled && setState({ uuid: patient.uuid, rows: [], failed: true }))
    return () => {
      cancelled = true
    }
  }, [patient.uuid])

  // Only this patient's answer (not the last patient's, while this one loads).
  if (state.uuid !== patient.uuid) return null
  if (state.failed) return <p className="mt-2 text-xs text-neutral-500">The doctor&apos;s prescriptions could not be loaded.</p>
  if (state.rows.length === 0) return null

  const onBill = new Set(lines.map((l) => l.rxItem).filter(Boolean))
  const addable = state.rows.filter((item) => !blocked(item) && !onBill.has(item.uuid))

  return (
    <section aria-label="Doctor's prescription" className="mt-3 rounded-xl border border-border bg-primary-tint/40 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-primary-text">
          <Pill size={14} /> Doctor&apos;s prescription
        </p>
        {addable.length > 1 && (
          <button type="button" onClick={() => onAdd(addable)} className="rounded-full bg-primary px-3 py-1 text-xs font-semibold text-white hover:bg-primary-hover">
            Add all ({addable.length})
          </button>
        )}
      </div>
      <ul className="mt-2.5 space-y-2">
        {state.rows.map((item) => {
          const why = blocked(item)
          const added = onBill.has(item.uuid)
          const stock = Number(item.product?.stock_quantity ?? 0)
          return (
            <li key={item.uuid} className="flex items-start gap-3 rounded-lg bg-white px-3 py-2.5 shadow-soft">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold leading-snug text-neutral-900">{item.name}</p>
                {item.dosage && <p className="text-xs text-neutral-600">{item.dosage}</p>}
                <p className="mt-0.5 text-[11px] text-neutral-500">
                  {item.due} to give{item.dispensed_quantity > 0 ? ` (${item.dispensed_quantity} of ${item.quantity} given)` : ''}
                  {item.product && ` · ${formatMoney(item.product.price)} each`}
                  {item.product && stock > 0 && stock < item.due && ` · only ${stock} in stock`}
                  {item.doctor && ` · ${item.doctor}`}
                </p>
              </div>
              {added ? (
                <span className="flex shrink-0 items-center gap-1 rounded-full bg-success-tint px-2.5 py-1 text-xs font-semibold text-success">
                  <Check size={13} /> On the bill
                </span>
              ) : why ? (
                <span className="shrink-0 rounded-full bg-neutral-100 px-2.5 py-1 text-[11px] font-medium text-neutral-500">{why}</span>
              ) : (
                <button
                  type="button"
                  onClick={() => onAdd([item])}
                  className="flex shrink-0 items-center gap-1 rounded-full border border-primary/30 bg-white px-3 py-1 text-xs font-semibold text-primary-text hover:bg-primary-tint"
                  aria-label={`Add ${item.name} to the bill`}
                >
                  <Plus size={13} /> Add
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
