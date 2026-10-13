import { useState } from 'react'
import { Button, Checkbox, Input, Modal } from '@/components/ui'
import { useResetBranchSettings, useUpdateBranchSettings } from '@/hooks/useServices'
import { useToast } from '@/hooks/useToast'
import { formatCurrencyPrecise } from '@/utils/format'

function initialValue(item, field) {
  if (!item?.at_branch?.has_price_override) return ''
  const value = item[field]
  return value === null || value === undefined ? '' : String(value)
}

/**
 * A salon-menu item as one branch offers it: that branch's own price (blank
 * = the salon price) and whether it's offered there at all. The website's
 * default menu and every other branch are unaffected.
 */
export function BranchPriceModal({ item, branchName, onClose }) {
  const updateSettings = useUpdateBranchSettings()
  const resetSettings = useResetBranchSettings()
  const toast = useToast()
  const [price, setPrice] = useState(() => initialValue(item, 'price'))
  const [salePrice, setSalePrice] = useState(() => initialValue(item, 'discount_price'))
  const [offered, setOffered] = useState(() => !item?.at_branch?.is_hidden)
  const [errors, setErrors] = useState({})

  if (!item) return null

  const salonPrice = item.base_discount_price ?? item.base_price
  const isPending = updateSettings.isPending || resetSettings.isPending

  const save = () => {
    setErrors({})
    const onError = (error) => {
      const fieldErrors = error?.response?.data?.errors ?? {}
      setErrors({ price: fieldErrors.price?.[0], discount_price: fieldErrors.discount_price?.[0] })
      if (!fieldErrors.price && !fieldErrors.discount_price) toast.error('Save failed', error?.response?.data?.message ?? 'Please try again.')
    }

    // Both blank and still offered = simply the salon defaults again.
    if (price === '' && salePrice === '' && offered) {
      resetSettings.mutate(item.uuid, {
        onSuccess: () => {
          toast.success('Salon defaults restored', `"${item.name}" is offered at ${branchName} at the salon menu price.`)
          onClose()
        },
        onError,
      })
      return
    }

    updateSettings.mutate(
      { uuid: item.uuid, values: { price: price === '' ? null : Number(price), discount_price: salePrice === '' ? null : Number(salePrice), is_hidden: !offered } },
      {
        onSuccess: () => {
          toast.success(`Saved for ${branchName}`, offered ? `"${item.name}" is updated on ${branchName}'s menu.` : `"${item.name}" is no longer offered at ${branchName}.`)
          onClose()
        },
        onError,
      },
    )
  }

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={`Edit at ${branchName}`}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={isPending}>Cancel</Button>
          <Button onClick={save} isLoading={isPending}>Save</Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="rounded-lg bg-gray-50 px-4 py-3 text-sm">
          <p className="font-medium text-gray-900">{item.name}</p>
          <p className="mt-0.5 text-gray-500">
            Salon menu price: <span className="font-medium text-gray-800">{formatCurrencyPrecise(salonPrice)}</span>
            {item.base_discount_price != null && <span className="ml-1 text-xs line-through">{formatCurrencyPrecise(item.base_price)}</span>}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Input
            label="Your price"
            type="number"
            min="0"
            step="0.01"
            placeholder={String(item.base_price)}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            error={errors.price}
          />
          <Input
            label="Your sale price"
            type="number"
            min="0"
            step="0.01"
            placeholder="Optional"
            value={salePrice}
            onChange={(e) => setSalePrice(e.target.value)}
            error={errors.discount_price}
          />
        </div>
        <p className="text-xs text-gray-500">
          Only {branchName} uses this price — online bookings for this branch, its POS till and its bills. The website&apos;s default menu and other
          branches keep the salon price. Leave both blank to go back to the salon price.
        </p>
        <div className="border-t border-gray-100 pt-4">
          <Checkbox label={`Offered at ${branchName}`} checked={offered} onChange={(e) => setOffered(e.target.checked)} />
          <p className="mt-1 text-xs text-gray-500">
            Untick to take it off {branchName}&apos;s menu — it can no longer be booked or billed here, but stays on the salon menu.
          </p>
        </div>
        <p className="text-xs text-gray-500">
          The name, photo and description belong to the salon menu, which the Super Admin manages for every branch.
        </p>
      </div>
    </Modal>
  )
}
