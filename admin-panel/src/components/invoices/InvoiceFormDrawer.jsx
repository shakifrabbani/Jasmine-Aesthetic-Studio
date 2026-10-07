import { useEffect } from 'react'
import { useForm, useFieldArray } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Plus, Trash2 } from 'lucide-react'
import { Drawer } from '@/components/ui/Drawer'
import { Button, Input, Select, Textarea } from '@/components/ui'
import { useCreateInvoice, useUpdateInvoice } from '@/hooks/useInvoices'
import { useCustomersList } from '@/hooks/useCustomers'
import { useServicesList } from '@/hooks/useServices'
import { useToast } from '@/hooks/useToast'
import { applyApiErrors } from '@/utils/applyApiErrors'
import { formatCurrencyPrecise } from '@/utils/format'
import { BranchField } from '@/components/branches/BranchField'
import { BranchBadge } from '@/components/branches/BranchBadge'
import { useBranchFocus, useBranchPayload } from '@/hooks/useBranches'

const DEALS_CATEGORY = 'Deals & Packages'

const itemSchema = z.object({
  // Optional link to the service/deal this line was rung up from. The price
  // and description stay freely editable after picking one — the picker just
  // pre-fills them (see handlePickService).
  service_uuid: z.string().optional(),
  description: z.string().trim().min(1, 'Required'),
  quantity: z.string().refine((v) => Number.isInteger(Number(v)) && Number(v) >= 1, 'Min 1'),
  unit_price: z.string().refine((v) => !isNaN(Number(v)) && Number(v) >= 0, 'Invalid'),
})

const invoiceSchema = z.object({
  branch_uuid: z.string(),
  customer_uuid: z.string().min(1, 'Select a customer'),
  issue_date: z.string().min(1, 'Required'),
  due_date: z.string(),
  discount_amount: z.string().refine((v) => v === '' || (!isNaN(Number(v)) && Number(v) >= 0), 'Invalid'),
  tax_rate: z.string().refine((v) => v === '' || (!isNaN(Number(v)) && Number(v) >= 0 && Number(v) <= 100), 'Invalid'),
  notes: z.string().max(2000).or(z.literal('')),
  items: z.array(itemSchema).min(1, 'Add at least one item'),
})

const emptyItem = { service_uuid: '', description: '', quantity: '1', unit_price: '' }
const emptyValues = {
  branch_uuid: '',
  customer_uuid: '', issue_date: new Date().toISOString().slice(0, 10), due_date: '',
  discount_amount: '', tax_rate: '', notes: '', items: [emptyItem],
}

function valuesFromInvoice(invoice) {
  return {
    branch_uuid: invoice.branch?.uuid ?? '',
    customer_uuid: invoice.customer?.uuid ?? '',
    issue_date: invoice.issue_date ? invoice.issue_date.slice(0, 10) : '',
    due_date: invoice.due_date ? invoice.due_date.slice(0, 10) : '',
    discount_amount: invoice.discount_amount ? String(invoice.discount_amount) : '',
    tax_rate: '',
    notes: invoice.notes ?? '',
    items: invoice.items?.length
      ? invoice.items.map((i) => ({
          service_uuid: i.service?.uuid ?? '',
          description: i.description,
          quantity: String(i.quantity),
          unit_price: String(i.unit_price),
        }))
      : [emptyItem],
  }
}

export function InvoiceFormDrawer({ isOpen, onClose, invoice }) {
  const isEditing = Boolean(invoice)
  const createInvoice = useCreateInvoice()
  const updateInvoice = useUpdateInvoice()
  const toast = useToast()
  const { needsBranchField } = useBranchFocus()
  const withBranch = useBranchPayload()

  const { data: customersPage } = useCustomersList({ per_page: 100 })
  const { data: servicesPage } = useServicesList({ per_page: 500, 'filter[status]': 'published' })

  const {
    register,
    control,
    handleSubmit,
    watch,
    setError,
    setValue,
    reset,
    formState: { errors },
  } = useForm({ resolver: zodResolver(invoiceSchema), defaultValues: emptyValues })

  const { fields, append, remove } = useFieldArray({ control, name: 'items' })

  useEffect(() => {
    if (!isOpen) return
    reset(invoice ? valuesFromInvoice(invoice) : emptyValues)
  }, [isOpen, invoice, reset])

  const watchedItems = watch('items')
  const discountInput = watch('discount_amount')
  const taxRateInput = watch('tax_rate')

  const subtotal = (watchedItems ?? []).reduce((sum, item) => {
    const qty = Number(item.quantity) || 0
    const price = Number(item.unit_price) || 0
    return sum + qty * price
  }, 0)
  const discount = Math.min(Math.max(Number(discountInput) || 0, 0), subtotal)
  const taxable = subtotal - discount
  const taxRate = Math.max(Number(taxRateInput) || 0, 0)
  const tax = round2((taxable * taxRate) / 100)
  const total = round2(taxable + tax)

  function round2(n) {
    return Math.round(n * 100) / 100
  }

  // Services + deals for the per-line picker. Deals are just services in one
  // category — surface them as their own group, deals first, so the operator
  // can tell a package apart from a single service at a glance.
  const allServices = (servicesPage?.data ?? []).filter((s) => s.status === 'published')
  const serviceByUuid = new Map(allServices.map((s) => [s.uuid, s]))
  const sortByName = (a, b) => a.name.localeCompare(b.name)
  const serviceOptions = [
    { value: '', label: '— Custom line (no service) —' },
    ...allServices
      .filter((s) => s.category === DEALS_CATEGORY)
      .sort(sortByName)
      .map((s) => ({ value: s.uuid, label: `Deal — ${s.name}` })),
    ...allServices
      .filter((s) => s.category !== DEALS_CATEGORY)
      .sort(sortByName)
      .map((s) => ({ value: s.uuid, label: s.name })),
  ]

  // Picking a service/deal pre-fills that line's description and price from
  // the catalogue (discounted price wins), then leaves both editable so the
  // operator can charge a custom amount. Clearing the picker leaves the
  // typed-in values untouched.
  const handlePickService = (index, uuid) => {
    setValue(`items.${index}.service_uuid`, uuid, { shouldDirty: true })
    const svc = serviceByUuid.get(uuid)
    if (!svc) return
    setValue(`items.${index}.description`, svc.name, { shouldDirty: true, shouldValidate: true })
    // The price at the branch in context (its own price, sale first).
    const price = svc.effective_price ?? svc.discount_price ?? svc.price
    if (price != null) {
      setValue(`items.${index}.unit_price`, String(price), { shouldDirty: true, shouldValidate: true })
    }
  }

  const isPending = createInvoice.isPending || updateInvoice.isPending

  const onSubmit = (formValues) => {
    if (!isEditing && needsBranchField && !formValues.branch_uuid) {
      setError('branch_uuid', { message: 'Choose which branch issued this invoice' })
      return
    }

    // The branch (and its invoice-number prefix) is fixed once issued.
    const { branch_uuid: _branch, ...editable } = formValues
    const values = isEditing ? editable : withBranch(formValues)
    const payload = {
      ...values,
      due_date: values.due_date || '',
      discount_amount: values.discount_amount || 0,
      tax_rate: values.tax_rate || 0,
      items: values.items.map((i) => ({
        service_uuid: i.service_uuid || null,
        description: i.description,
        quantity: Number(i.quantity),
        unit_price: Number(i.unit_price),
      })),
    }

    const onError = (error) => {
      const message = applyApiErrors(error, setError)
      if (message) toast.error(isEditing ? 'Update failed' : 'Create failed', message)
    }

    if (isEditing) {
      updateInvoice.mutate(
        { uuid: invoice.uuid, values: payload },
        {
          onSuccess: () => {
            toast.success('Invoice updated', `${invoice.invoice_number} has been saved.`)
            onClose()
          },
          onError,
        },
      )
    } else {
      createInvoice.mutate(payload, {
        onSuccess: (created) => {
          toast.success('Invoice created', `${created.invoice_number} has been created.`)
          onClose()
        },
        onError,
      })
    }
  }

  const customerOptions = (customersPage?.data ?? []).map((c) => ({ value: c.uuid, label: `${c.name} — ${c.phone}` }))

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? `Edit ${invoice.invoice_number}` : 'New Invoice'}
      size="lg"
      footer={
        <div className="flex items-center justify-between">
          <div className="text-sm text-gray-600">
            Total: <span className="font-semibold text-gray-900">{formatCurrencyPrecise(total)}</span>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose} disabled={isPending}>Cancel</Button>
            <Button onClick={handleSubmit(onSubmit)} isLoading={isPending}>
              {isEditing ? 'Save changes' : 'Create invoice'}
            </Button>
          </div>
        </div>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        {isEditing ? (
          invoice.branch && (
            <p className="flex items-center gap-2 text-xs text-gray-500">Issued by <BranchBadge branch={invoice.branch} /></p>
          )
        ) : (
          <BranchField
            helperText="Sets the invoice number prefix (e.g. GUL-2026-00012)."
            error={errors.branch_uuid?.message}
            {...register('branch_uuid')}
          />
        )}

        <Select
          label="Customer"
          placeholder="Select a customer"
          options={customerOptions}
          error={errors.customer_uuid?.message}
          disabled={isEditing}
          {...register('customer_uuid')}
        />

        <div className="grid grid-cols-2 gap-4">
          <Input label="Issue date" type="date" error={errors.issue_date?.message} {...register('issue_date')} />
          <Input label="Due date" type="date" error={errors.due_date?.message} {...register('due_date')} />
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <label className="block text-sm font-medium text-gray-700">Items / Services</label>
            <Button type="button" size="sm" variant="outline" leadingIcon={Plus} onClick={() => append(emptyItem)}>
              Add item
            </Button>
          </div>
          {errors.items?.message && <p className="mb-2 text-xs text-red-600">{errors.items.message}</p>}
          <div className="space-y-3">
            {fields.map((field, index) => (
              <div key={field.id} className="rounded-lg border border-gray-200 p-2.5">
                <div className="flex items-start gap-2">
                  <div className="flex-1">
                    <Select
                      options={serviceOptions}
                      aria-label="Service or deal"
                      error={errors.items?.[index]?.service_uuid?.message}
                      {...register(`items.${index}.service_uuid`, {
                        onChange: (e) => handlePickService(index, e.target.value),
                      })}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => fields.length > 1 && remove(index)}
                    disabled={fields.length <= 1}
                    className="mt-1 rounded-md p-2 text-gray-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                    aria-label="Remove item"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
                <div className="mt-2 grid grid-cols-12 items-start gap-2">
                  <div className="col-span-7">
                    <Input placeholder="Description" error={errors.items?.[index]?.description?.message} {...register(`items.${index}.description`)} />
                  </div>
                  <div className="col-span-2">
                    <Input type="number" min="1" placeholder="Qty" error={errors.items?.[index]?.quantity?.message} {...register(`items.${index}.quantity`)} />
                  </div>
                  <div className="col-span-3">
                    <Input type="number" step="0.01" min="0" placeholder="Unit price" error={errors.items?.[index]?.unit_price?.message} {...register(`items.${index}.unit_price`)} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Input label="Discount (PKR)" type="number" step="0.01" min="0" error={errors.discount_amount?.message} {...register('discount_amount')} />
          <Input label="Tax rate (%)" type="number" step="0.01" min="0" max="100" error={errors.tax_rate?.message} {...register('tax_rate')} />
        </div>

        <div className="rounded-lg bg-gray-50 p-3 text-sm">
          <div className="flex justify-between text-gray-600"><span>Subtotal</span><span>{formatCurrencyPrecise(subtotal)}</span></div>
          <div className="flex justify-between text-gray-600"><span>Discount</span><span>-{formatCurrencyPrecise(discount)}</span></div>
          <div className="flex justify-between text-gray-600"><span>Tax</span><span>{formatCurrencyPrecise(tax)}</span></div>
          <div className="mt-1 flex justify-between border-t border-gray-200 pt-1 font-semibold text-gray-900"><span>Total</span><span>{formatCurrencyPrecise(total)}</span></div>
        </div>

        <Textarea label="Notes" rows={3} error={errors.notes?.message} {...register('notes')} />
      </form>
    </Drawer>
  )
}
