import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Drawer } from '@/components/ui/Drawer'
import { Button, Input, Select, Skeleton } from '@/components/ui'
import { useAdjustStock, useStockMovements } from '@/hooks/useProducts'
import { useToast } from '@/hooks/useToast'
import { applyApiErrors } from '@/utils/applyApiErrors'
import { formatDateTime } from '@/utils/format'

const TYPE_OPTIONS = [
  { value: 'restock', label: 'Restock — new units arrived' },
  { value: 'adjustment', label: 'Correction — count was wrong, damage, loss' },
]

const stockSchema = z.object({
  type: z.enum(['restock', 'adjustment']),
  // A restock adds; a correction may add or remove — so a sign is allowed here and checked on submit.
  change: z.string().refine((v) => /^-?\d+$/.test(v.trim()) && Number(v) !== 0, 'Enter a whole number of units (not 0)'),
  note: z.string().max(255),
})

const emptyValues = { type: 'restock', change: '', note: '' }

/**
 * A product's stock: the number now, a form to restock or correct it, and the
 * history of every change (who, when, which bill). The only place stock is
 * changed by hand — each change is recorded, and can't take the count below
 * zero.
 */
export function ProductStockDrawer({ isOpen, onClose, product }) {
  const adjust = useAdjustStock()
  const toast = useToast()
  const [page, setPage] = useState(1)
  const movements = useStockMovements(product?.uuid, { page, per_page: 8 }, isOpen)

  const {
    register,
    handleSubmit,
    setError,
    reset,
    watch,
    formState: { errors },
  } = useForm({ resolver: zodResolver(stockSchema), defaultValues: emptyValues })

  useEffect(() => {
    if (!isOpen) return
    reset(emptyValues)
    setPage(1)
  }, [isOpen, product?.uuid, reset])

  const type = watch('type')
  const rows = movements.data?.data ?? []
  const meta = movements.data?.meta

  const onSubmit = (values) => {
    const change = Number(values.change)
    if (values.type === 'restock' && change < 0) {
      setError('change', { message: 'A restock adds units — choose Correction to take units off' })
      return
    }

    adjust.mutate(
      { uuid: product.uuid, values: { type: values.type, change, note: values.note || undefined } },
      {
        onSuccess: (updated) => {
          toast.success('Stock updated', `"${product.name}" now has ${updated.stock_quantity} in stock.`)
          reset(emptyValues)
          setPage(1)
        },
        onError: (error) => {
          const message = applyApiErrors(error, setError)
          if (message) toast.error('Could not change the stock', message)
        },
      },
    )
  }

  if (!product) return null

  return (
    <Drawer isOpen={isOpen} onClose={onClose} title={`Stock — ${product.name}`}>
      <div className="space-y-6">
        <div className="rounded-lg bg-gray-50 px-4 py-3">
          <p className="text-xs uppercase tracking-wide text-gray-500">In stock now</p>
          <p className="text-3xl font-semibold text-gray-900">{product.stock_quantity}</p>
          {product.is_out_of_stock && <p className="mt-1 text-xs font-medium text-red-600">Out of stock — the till can&apos;t sell it.</p>}
          {product.is_low_stock && <p className="mt-1 text-xs font-medium text-amber-600">Running low (at or below {product.low_stock_at}).</p>}
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <Select label="What happened" options={TYPE_OPTIONS} {...register('type')} />
          <Input
            label={type === 'restock' ? 'Units added' : 'Units to add (+) or remove (−)'}
            inputMode="numeric"
            placeholder={type === 'restock' ? 'e.g. 50' : 'e.g. -3'}
            error={errors.change?.message}
            {...register('change')}
          />
          <Input label="Note" placeholder="Optional — supplier, reason…" error={errors.note?.message} {...register('note')} />
          <Button type="submit" isLoading={adjust.isPending} className="w-full">
            Record stock change
          </Button>
        </form>

        <div>
          <h3 className="mb-2 text-sm font-semibold text-gray-900">History</h3>
          {movements.isLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : rows.length === 0 ? (
            <p className="text-sm text-gray-500">No stock changes recorded yet.</p>
          ) : (
            <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200">
              {rows.map((row, index) => (
                <li key={`${row.created_at}-${index}`} className="flex items-start justify-between gap-3 px-3 py-2.5 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium text-gray-900">
                      {row.type_label}
                      {row.invoice_number ? <span className="ml-1 font-normal text-gray-500">· {row.invoice_number}</span> : null}
                    </p>
                    <p className="truncate text-xs text-gray-500">
                      {formatDateTime(row.created_at)}
                      {row.by ? ` · ${row.by}` : ''}
                      {row.note ? ` · ${row.note}` : ''}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className={`font-semibold ${row.quantity_change < 0 ? 'text-red-600' : 'text-green-600'}`}>
                      {row.quantity_change > 0 ? '+' : ''}
                      {row.quantity_change}
                    </p>
                    <p className="text-xs text-gray-400">→ {row.balance_after}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {meta && meta.last_page > 1 && (
            <div className="mt-3 flex items-center justify-between text-xs text-gray-500">
              <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Newer
              </Button>
              <span>
                Page {meta.current_page} of {meta.last_page}
              </span>
              <Button size="sm" variant="outline" disabled={page >= meta.last_page} onClick={() => setPage((p) => p + 1)}>
                Older
              </Button>
            </div>
          )}
        </div>
      </div>
    </Drawer>
  )
}
