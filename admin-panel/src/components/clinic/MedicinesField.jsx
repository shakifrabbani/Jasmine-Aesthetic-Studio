import { Pill, Plus, Trash2 } from 'lucide-react'
import { Button, Input, Select } from '@/components/ui'
import { useClinicLookup } from '@/hooks/useClinic'
import { OTHER_MEDICINE as OTHER } from '@/utils/medicines'

/**
 * The doctor's medicines: each picked from the clinic's pharmacy (the counter
 * then gives it from the till) or written by name when it's bought elsewhere,
 * with how many and how to take it. A medicine the counter has already given
 * stays, and can't be cut below what was given.
 */
export function MedicinesField({ value, onChange, errors = {} }) {
  const { data = [] } = useClinicLookup('products', {}, true)
  // Medicines first, then the clinic's other products (a cream, a sunscreen).
  const stocked = [...data].sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type === 'pharmacy' ? -1 : 1))
  const options = [
    { value: '', label: 'Choose a medicine…' },
    ...stocked.map((p) => ({ value: p.uuid, label: `${p.name} · ${p.stock_quantity > 0 ? `${p.stock_quantity} in stock` : 'out of stock'}${p.is_expired ? ' · expired' : ''}` })),
    { value: OTHER, label: 'Not in our pharmacy — write the name' },
  ]

  const update = (index, patch) => onChange(value.map((row, i) => (i === index ? { ...row, ...patch } : row)))
  const add = () => onChange([...value, { product_uuid: '', name: '', quantity: '1', dosage: '', dispensed: 0 }])
  const remove = (index) => onChange(value.filter((_, i) => i !== index))
  const errorOf = (index, key) => errors[`medicines.${index}.${key}`]

  return (
    <div>
      <p className="mb-1 flex items-center gap-1.5 text-sm font-medium text-gray-700">
        <Pill size={15} className="text-primary" /> Medicines
      </p>
      <p className="mb-3 text-xs text-gray-500">Medicines from the clinic&apos;s pharmacy show at the POS counter for this patient, to be given and billed there.</p>
      <div className="space-y-3">
        {value.map((row, i) => {
          const given = row.dispensed > 0
          const known = row.product_uuid && row.product_uuid !== OTHER && !stocked.some((p) => p.uuid === row.product_uuid)
          return (
            <div key={row.uuid ?? `new-${i}`} className="rounded-lg border border-gray-200 bg-gray-50/60 p-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_6rem]">
                <Select
                  label="Medicine"
                  value={row.product_uuid}
                  disabled={given}
                  error={errorOf(i, 'product_uuid')}
                  onChange={(e) => update(i, { product_uuid: e.target.value })}
                  // One since made inactive still shows on the consultation that prescribed it.
                  options={known ? [{ value: row.product_uuid, label: 'A medicine no longer in the pharmacy' }, ...options] : options}
                />
                <Input
                  label="Quantity"
                  type="number"
                  min={Math.max(1, row.dispensed)}
                  value={row.quantity}
                  error={errorOf(i, 'quantity')}
                  onChange={(e) => update(i, { quantity: e.target.value })}
                />
              </div>
              {row.product_uuid === OTHER && (
                <div className="mt-3">
                  <Input label="Medicine name" placeholder="e.g. Isotretinoin 20 mg" value={row.name} error={errorOf(i, 'name')} onChange={(e) => update(i, { name: e.target.value })} />
                </div>
              )}
              <div className="mt-3 flex items-end gap-2">
                <Input
                  label="How to take it"
                  placeholder="e.g. 1 tablet twice a day for 2 weeks"
                  value={row.dosage}
                  error={errorOf(i, 'dosage')}
                  onChange={(e) => update(i, { dosage: e.target.value })}
                />
                {!given && (
                  <button type="button" onClick={() => remove(i)} className="mb-0.5 rounded-md p-2.5 text-gray-400 hover:bg-red-50 hover:text-red-600" aria-label="Remove this medicine">
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
              {given && <p className="mt-2 text-xs font-medium text-green-700">{row.dispensed} given at the counter. It stays on the prescription.</p>}
            </div>
          )
        })}
      </div>
      {errors.medicines && <p className="mt-2 text-xs text-red-600">{errors.medicines}</p>}
      <Button variant="outline" size="sm" leadingIcon={Plus} className="mt-3" onClick={add}>
        Add a medicine
      </Button>
    </div>
  )
}
