import { Boxes, Plus, Trash2, Wand2 } from 'lucide-react'
import { Button, Checkbox, Input } from '@/components/ui'
import { formatCurrency } from '@/utils/format'
import { packProblem, packWarning, perBase } from '@/utils/packaging'

const PRESETS = { tablet: [['Strip', 10], ['Box', 100]], capsule: [['Strip', 10], ['Box', 30]], ml: [['Bottle', 120]], unit: [['Pack', 10]] }

/**
 * A medicine's packs: the base unit it is counted in (from the form), then each pack it comes or sells in,
 * how many base units one holds, its selling price and its purchase price. Shows what each costs per base
 * unit, suggests a price from the base price, and warns when a pack sells below cost or above the MRP.
 * Every medicine has its own packs: nothing assumes a box holds 10 strips.
 */
export function PackagingField({ value, values, onChange, errors = {} }) {
  const baseUnit = (values.base_unit || 'unit').trim()
  const context = { basePrice: values.price, baseCost: values.cost_price, mrp: values.mrp, baseUnit }
  const update = (index, patch) => onChange(value.map((row, i) => (i === index ? { ...row, ...patch } : row)))
  const add = (name = '', size = '') => onChange([...value, { name, base_quantity: String(size), price: '', cost_price: '', is_purchase_unit: false }])
  const remove = (index) => onChange(value.filter((_, i) => i !== index))
  const presets = (PRESETS[baseUnit.toLowerCase()] ?? []).filter(([name]) => !value.some((r) => r.name.toLowerCase() === name.toLowerCase()))

  return (
    <div className="rounded-xl border border-gray-200 bg-gray-50/60 p-4">
      <p className="flex items-center gap-1.5 text-sm font-medium text-gray-800">
        <Boxes size={15} className="text-primary" /> Packs
      </p>
      <p className="mt-0.5 text-xs text-gray-500">
        Stock is counted in {baseUnit}s. Add each pack it is bought or sold in, with how many {baseUnit}s one holds. Leave a selling price empty for a pack you only buy in.
      </p>

      {/* The base unit, priced in the form above. */}
      <div className="mt-3 flex items-center justify-between rounded-lg bg-white px-3 py-2 text-sm">
        <span className="font-medium text-gray-900">1 {baseUnit}</span>
        <span className="text-gray-600">{values.price !== '' && values.price != null ? formatCurrency(values.price) : 'Set the price above'}</span>
      </div>

      <div className="mt-2 space-y-2">
        {value.map((row, i) => {
          const problem = errors[`units.${i}.name`] ?? errors[`units.${i}.base_quantity`] ?? errors[`units.${i}.price`] ?? packProblem(row, context)
          const warning = packWarning(row, context)
          const each = perBase(row.price, row.base_quantity)
          const suggested = values.price !== '' && Number(row.base_quantity) >= 2 ? Math.round(Number(values.price) * Number(row.base_quantity) * 100) / 100 : null
          return (
            <div key={row.uuid ?? `new-${i}`} className="rounded-lg border border-gray-200 bg-white p-3">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-[1.2fr_1fr_1fr_1fr_auto]">
                <Input label="Pack" placeholder="e.g. Strip" value={row.name} onChange={(e) => update(i, { name: e.target.value })} />
                <Input label={`${baseUnit}s in it`} type="number" min="2" value={row.base_quantity} onChange={(e) => update(i, { base_quantity: e.target.value })} />
                <Input label="Selling price" type="number" min="0" step="0.01" placeholder="Not sold" value={row.price} onChange={(e) => update(i, { price: e.target.value })} />
                <Input label="Purchase price" type="number" min="0" step="0.01" placeholder="Optional" value={row.cost_price} onChange={(e) => update(i, { cost_price: e.target.value })} />
                <button type="button" onClick={() => remove(i)} className="mt-6 self-start rounded-md p-2.5 text-gray-400 hover:bg-red-50 hover:text-red-600" aria-label={`Remove the ${row.name || 'pack'}`}>
                  <Trash2 size={16} />
                </button>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                {Number(row.base_quantity) >= 2 && <span className="text-gray-600">1 {row.name || 'pack'} = {row.base_quantity} {baseUnit}s</span>}
                {each != null && <span className="text-gray-600">{formatCurrency(each)} per {baseUnit}</span>}
                {suggested != null && String(suggested) !== String(row.price) && (
                  <button type="button" onClick={() => update(i, { price: String(suggested) })} className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
                    <Wand2 size={12} /> Use {formatCurrency(suggested)} ({row.base_quantity} × {formatCurrency(values.price)})
                  </button>
                )}
                <Checkbox label="Bought in this pack" checked={row.is_purchase_unit} onChange={(e) => update(i, { is_purchase_unit: e.target.checked })} />
              </div>
              {problem && <p className="mt-1 text-xs text-red-600">{problem}</p>}
              {!problem && warning && <p className="mt-1 text-xs text-amber-700">{warning}</p>}
            </div>
          )
        })}
      </div>
      {errors.units && <p className="mt-2 text-xs text-red-600">{errors.units}</p>}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" leadingIcon={Plus} onClick={() => add()}>
          Add a pack
        </Button>
        {presets.map(([name, size]) => (
          <button key={name} type="button" onClick={() => add(name, size)} className="rounded-full border border-gray-300 px-3 py-1 text-xs text-gray-700 hover:border-primary hover:text-primary">
            + {name} of {size}
          </button>
        ))}
      </div>
    </div>
  )
}
