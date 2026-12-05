import { Minus, Plus } from 'lucide-react'
import { Modal } from '../ui/Feedback'
import { Button } from '../ui/Button'
import { formatMoney } from '../../lib/format'
import { sellable } from '../../lib/clinicBill'

/**
 * Which pack of a medicine goes on the bill: its base unit (a tablet) or one of the packs it is sold in
 * (a strip of 10, a box of 100), each at its own price, with how many can still be given from good stock
 * (what is already on the bill counted, in base units). Every tap puts one more on the bill.
 */
export function PackPicker({ product, lines, onAdd, onRemoveOne, onClose }) {
  const base = product.base_unit ?? 'unit'
  const onBill = lines.filter((l) => l.kind === 'product' && l.uuid === product.uuid).reduce((n, l) => n + l.quantity * (l.unit_base ?? 1), 0)
  const left = sellable(product) - onBill
  const options = [
    { uuid: null, name: base, base_quantity: 1, price: product.price },
    ...(product.units ?? []).filter((u) => u.price != null).sort((a, b) => a.base_quantity - b.base_quantity),
  ]
  const countOf = (unit) => lines.filter((l) => l.kind === 'product' && l.uuid === product.uuid && (l.unit_uuid ?? null) === unit.uuid && !l.rxItem).reduce((n, l) => n + l.quantity, 0)

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={`${product.name}${product.strength ? ` ${product.strength}` : ''}`}
      footer={
        <Button className="w-full" onClick={onClose}>
          Done
        </Button>
      }
    >
      <p className="text-sm text-neutral-600">
        {left > 0 ? `${left} ${base}${left === 1 ? '' : 's'} left to give` : 'Nothing left to give from good stock.'}
        {product.expired_quantity > 0 && <span className="text-error"> · {product.expired_quantity} expired (not sold)</span>}
      </p>
      <ul className="mt-3 space-y-2">
        {options.map((unit) => {
          const available = Math.floor(left / unit.base_quantity)
          const count = countOf(unit)
          const label = unit.uuid ? `${unit.name} of ${unit.base_quantity}` : `1 ${base}`
          return (
            <li key={unit.uuid ?? 'base'} className={`flex items-center gap-3 rounded-xl border px-4 py-3 ${count > 0 ? 'border-primary bg-primary-tint/40' : 'border-neutral-200'}`}>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-neutral-900">{label}</p>
                <p className="text-xs text-neutral-500">
                  {available > 0 ? `${available} available` : 'Not enough left'}
                  {unit.uuid && ` · ${formatMoney(Number(unit.price) / unit.base_quantity)} per ${base}`}
                </p>
              </div>
              <span className="font-bold text-primary-text">{formatMoney(unit.price)}</span>
              {count > 0 && (
                <button type="button" onClick={() => onRemoveOne(product, unit)} className="flex h-9 w-9 items-center justify-center rounded-full border border-neutral-300 hover:bg-neutral-100" aria-label={`One fewer ${label}`}>
                  <Minus size={15} />
                </button>
              )}
              {count > 0 && <span className="min-w-[1.5rem] text-center font-bold tabular-nums">{count}</span>}
              <button
                type="button"
                disabled={available < 1}
                onClick={() => onAdd(product, unit.uuid ? unit : null)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-40"
                aria-label={`Add ${label}`}
              >
                <Plus size={16} />
              </button>
            </li>
          )
        })}
      </ul>
    </Modal>
  )
}
