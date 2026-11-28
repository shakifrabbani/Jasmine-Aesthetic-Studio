import { Plus, Trash2 } from 'lucide-react'
import { Checkbox, Input, Select } from '@/components/ui'
import { PRICE_TYPES } from '@/utils/pricing'

const HAIR_LENGTHS = [
  { name: 'Short Hair', price: '' },
  { name: 'Medium Hair', price: '' },
  { name: 'Long Hair', price: '' },
]

/**
 * The pricing part of a service or treatment form: a fixed price, a range,
 * a price per option (hair length, body area…) or a price on request, a note
 * shown with the price, and a flag for a price still to be confirmed.
 * Controlled: `value` is pricingValues()'s shape, `onChange` gets the next one.
 */
export function PricingFields({ value, onChange, errors = {}, presets = true }) {
  const set = (patch) => onChange({ ...value, ...patch })
  const options = value.price_options ?? []
  const setOption = (index, patch) => set({ price_options: options.map((o, i) => (i === index ? { ...o, ...patch } : o)) })

  return (
    <div className="space-y-4 rounded-xl border border-gray-200 p-4">
      <Select label="Pricing" options={PRICE_TYPES} value={value.price_type} onChange={(e) => set({ price_type: e.target.value, ...(e.target.value === 'options' && options.length === 0 ? { price_options: [{ name: '', price: '' }] } : {}) })} />

      {value.price_type === 'fixed' && (
        <Input label="Price (PKR)" type="number" min="0" step="0.01" value={value.price} error={errors.price} onChange={(e) => set({ price: e.target.value })} />
      )}

      {value.price_type === 'range' && (
        <div className="grid grid-cols-2 gap-4">
          <Input label="From (PKR)" type="number" min="0" step="0.01" value={value.price} error={errors.price} onChange={(e) => set({ price: e.target.value })} />
          <Input label="To (PKR)" type="number" min="0" step="0.01" value={value.max_price} error={errors.max_price} onChange={(e) => set({ max_price: e.target.value })} />
        </div>
      )}

      {value.price_type === 'options' && (
        <div>
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-gray-700">Options and their prices</span>
            {presets && (
              <button type="button" onClick={() => set({ price_options: HAIR_LENGTHS.map((o) => ({ ...o, price: options.find((x) => x.name === o.name)?.price ?? '' })) })} className="text-xs font-medium text-primary hover:underline">
                Use hair lengths
              </button>
            )}
          </div>
          <div className="space-y-2">
            {options.map((option, index) => (
              <div key={index} className="flex items-start gap-2">
                <Input aria-label={`Option ${index + 1} name`} placeholder="e.g. Short Hair" value={option.name} onChange={(e) => setOption(index, { name: e.target.value })} />
                <Input aria-label={`Option ${index + 1} price`} placeholder="Price" type="number" min="0" step="0.01" value={option.price} onChange={(e) => setOption(index, { price: e.target.value })} />
                <button type="button" aria-label={`Remove option ${index + 1}`} onClick={() => set({ price_options: options.filter((_, i) => i !== index) })} className="mt-2 rounded-md p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600">
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
          {errors.price_options && <p className="mt-1 text-xs text-red-600">{errors.price_options}</p>}
          <button type="button" onClick={() => set({ price_options: [...options, { name: '', price: '' }] })} className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
            <Plus size={15} /> Add option
          </button>
        </div>
      )}

      <Input
        label="Price note"
        placeholder={value.price_type === 'on_request' ? 'e.g. Price varies by size' : 'e.g. For 2 sessions'}
        helperText="Shown with the price on the website."
        value={value.price_note}
        error={errors.price_note}
        onChange={(e) => set({ price_note: e.target.value })}
      />
      <Checkbox label="Price still to be confirmed (shown only in the admin panel)" checked={value.price_to_confirm} onChange={(e) => set({ price_to_confirm: e.target.checked })} />
    </div>
  )
}
