import { useState } from 'react'
import { Plus, ShoppingBag, Trash2, X } from 'lucide-react'
import { useCart } from '../../providers/CartContext'
import { useCatalog } from '../../providers/CatalogContext'
import { useSession } from '../../providers/SessionContext'
import { formatMoney } from '../../lib/format'
import { Button } from '../ui/Button'
import { SelectField } from '../ui/Field'
import { CustomerLookup } from './CustomerLookup'
import { DiscountControl, PaymentControl } from './PaymentControls'

/**
 * The right-hand bill: who it's for, who did the work, the lines (prices
 * editable for a one-off adjustment), discount, payment — and Charge.
 */
export function CartPanel({ payment, onPaymentChange, onCharge, isCharging, error }) {
  const cart = useCart()
  const { staff } = useCatalog()
  const { settings, paymentMethods } = useSession()
  const currency = settings?.currency ?? 'PKR'
  const [custom, setCustom] = useState({ label: '', price: '' })

  const addCustom = () => {
    if (!custom.label.trim() || custom.price === '' || Number(custom.price) < 0) return
    cart.addCustom(custom.label.trim(), Number(custom.price))
    setCustom({ label: '', price: '' })
  }

  const isEmpty = cart.lines.length === 0

  return (
    <aside className="flex h-full w-[440px] shrink-0 flex-col border-l border-neutral-200 bg-white">
      <div className="flex items-center justify-between border-b border-neutral-100 px-6 py-4">
        <p className="flex items-center gap-2 font-semibold">
          <ShoppingBag size={18} className="text-primary" /> Current bill
        </p>
        {!isEmpty && (
          <button type="button" onClick={cart.clear} className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-neutral-500 hover:bg-error-tint hover:text-error">
            <Trash2 size={13} /> Clear
          </button>
        )}
      </div>

      <div className="scrollbar-thin flex-1 space-y-5 overflow-y-auto px-6 py-5">
        <CustomerLookup customer={cart.customer} onChange={cart.setCustomer} />

        <SelectField
          label="Served by"
          placeholder="Not recorded"
          options={staff.map((member) => ({ value: member.uuid, label: member.designation ? `${member.name} — ${member.designation}` : member.name }))}
          value={cart.staffUuid}
          onChange={(e) => cart.setStaffUuid(e.target.value)}
        />

        <div>
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-neutral-500">Items</span>
          {isEmpty ? (
            <p className="rounded-xl bg-neutral-50 px-4 py-6 text-center text-sm text-neutral-400">Tap services on the menu to add them.</p>
          ) : (
            <div className="divide-y divide-neutral-100 rounded-xl border border-neutral-200">
              {cart.lines.map((line) => (
                <div key={line.id} className="flex items-center gap-2 px-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{line.label}</p>
                    {line.custom ? (
                      <p className="text-[11px] text-neutral-400">Custom item</p>
                    ) : (
                      line.unitPrice !== line.catalogPrice && <p className="text-[11px] text-warning">Price adjusted (menu {formatMoney(line.catalogPrice, currency)})</p>
                    )}
                  </div>
                  <input
                    type="number"
                    min="0"
                    inputMode="decimal"
                    value={line.unitPrice}
                    onChange={(e) => cart.setLinePrice(line.id, e.target.value)}
                    className="h-9 w-24 rounded-lg border border-neutral-200 px-2 text-right text-sm focus:border-primary focus:outline-none"
                    aria-label={`Price for ${line.label}`}
                  />
                  <button type="button" onClick={() => cart.removeLine(line.id)} className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-error" aria-label={`Remove ${line.label}`}>
                    <X size={16} />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="mt-2 flex gap-2">
            <input
              value={custom.label}
              onChange={(e) => setCustom((c) => ({ ...c, label: e.target.value }))}
              onKeyDown={(e) => e.key === 'Enter' && addCustom()}
              placeholder="Custom item (e.g. cuticle oil)"
              className="h-10 min-w-0 flex-1 rounded-xl border border-dashed border-neutral-300 px-3 text-sm focus:border-primary focus:outline-none"
              aria-label="Custom item name"
            />
            <input
              type="number"
              min="0"
              value={custom.price}
              onChange={(e) => setCustom((c) => ({ ...c, price: e.target.value }))}
              onKeyDown={(e) => e.key === 'Enter' && addCustom()}
              placeholder="Price"
              className="h-10 w-24 rounded-xl border border-dashed border-neutral-300 px-3 text-right text-sm focus:border-primary focus:outline-none"
              aria-label="Custom item price"
            />
            <button
              type="button"
              onClick={addCustom}
              disabled={!custom.label.trim() || custom.price === ''}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-tint text-primary-text hover:bg-primary-soft disabled:opacity-40"
              aria-label="Add custom item"
            >
              <Plus size={18} />
            </button>
          </div>
        </div>

        {!isEmpty && (
          <>
            <DiscountControl discount={cart.discount} onChange={cart.setDiscount} currency={currency} />
            <PaymentControl methods={paymentMethods} payment={payment} onChange={onPaymentChange} total={cart.total} currency={currency} />
          </>
        )}
      </div>

      <div className="border-t border-neutral-100 bg-neutral-50/60 px-6 py-5">
        <div className="space-y-1 text-sm">
          <div className="flex justify-between text-neutral-500">
            <span>Subtotal</span>
            <span>{formatMoney(cart.subtotal, currency)}</span>
          </div>
          {cart.discountAmount > 0 && (
            <div className="flex justify-between text-primary-text">
              <span>Discount</span>
              <span>- {formatMoney(cart.discountAmount, currency)}</span>
            </div>
          )}
          <div className="flex items-baseline justify-between pt-1">
            <span className="font-semibold">Total</span>
            <span className="text-2xl font-bold">{formatMoney(cart.total, currency)}</span>
          </div>
        </div>

        {error && <p className="mt-3 rounded-xl bg-error-tint px-3 py-2.5 text-sm text-error">{error}</p>}

        <Button size="xl" className="mt-4 w-full" onClick={onCharge} isLoading={isCharging} disabled={isEmpty || cart.total <= 0}>
          Charge {formatMoney(cart.total, currency)}
        </Button>
      </div>
    </aside>
  )
}
