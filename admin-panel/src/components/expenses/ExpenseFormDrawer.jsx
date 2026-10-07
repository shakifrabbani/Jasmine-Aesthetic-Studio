import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Paperclip, X } from 'lucide-react'
import { Drawer } from '@/components/ui/Drawer'
import { Button, Input, Select, Textarea } from '@/components/ui'
import { useCreateExpense, useUpdateExpense } from '@/hooks/useExpenses'
import { useToast } from '@/hooks/useToast'
import { applyApiErrors } from '@/utils/applyApiErrors'
import { BranchField } from '@/components/branches/BranchField'
import { useBranchFocus, useBranchPayload } from '@/hooks/useBranches'
import { BranchBadge } from '@/components/branches/BranchBadge'

const CATEGORY_OPTIONS = [
  { value: 'rent', label: 'Rent' },
  { value: 'utilities', label: 'Utilities' },
  { value: 'salaries', label: 'Salaries' },
  { value: 'products', label: 'Products' },
  { value: 'marketing', label: 'Marketing' },
  { value: 'maintenance', label: 'Maintenance' },
  { value: 'other', label: 'Other' },
]

const METHOD_OPTIONS = [
  { value: '', label: 'Not specified' },
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card' },
  { value: 'bank_transfer', label: 'Bank Transfer' },
  { value: 'online', label: 'Online Payment' },
]

const expenseSchema = z.object({
  branch_uuid: z.string(),
  title: z.string().trim().min(1, 'Title is required').max(255),
  category: z.enum(['rent', 'utilities', 'salaries', 'products', 'marketing', 'maintenance', 'other']),
  amount: z.string().refine((v) => !isNaN(Number(v)) && Number(v) > 0, 'Enter a valid amount'),
  date: z.string().min(1, 'Required'),
  payment_method: z.string(),
  description: z.string().max(2000).or(z.literal('')),
})

const emptyValues = { branch_uuid: '', title: '', category: 'other', amount: '', date: new Date().toISOString().slice(0, 10), payment_method: '', description: '' }

const isImagePreview = (preview) => Boolean(preview) && (preview.startsWith('blob:') || /\.(png|jpe?g|webp|gif)$/i.test(preview))

function valuesFromExpense(expense) {
  return {
    branch_uuid: expense.branch?.uuid ?? '',
    title: expense.title,
    category: expense.category,
    amount: String(expense.amount),
    date: expense.date ? expense.date.slice(0, 10) : '',
    payment_method: expense.payment_method ?? '',
    description: expense.description ?? '',
  }
}

export function ExpenseFormDrawer({ isOpen, onClose, expense }) {
  const isEditing = Boolean(expense)
  const createExpense = useCreateExpense()
  const updateExpense = useUpdateExpense()
  const toast = useToast()
  const { needsBranchField } = useBranchFocus()
  const withBranch = useBranchPayload()

  const [receiptFile, setReceiptFile] = useState(null)
  const [receiptPreview, setReceiptPreview] = useState(null)
  const fileInputRef = useRef(null)

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm({ resolver: zodResolver(expenseSchema), defaultValues: emptyValues })

  useEffect(() => {
    if (!isOpen) return
    reset(expense ? valuesFromExpense(expense) : emptyValues)
    setReceiptFile(null)
    setReceiptPreview(expense?.receipt_url ?? null)
  }, [isOpen, expense, reset])

  const handleReceiptChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setReceiptFile(file)
    setReceiptPreview(file.type.startsWith('image/') ? URL.createObjectURL(file) : file.name)
  }

  const clearReceipt = () => {
    setReceiptFile(null)
    setReceiptPreview(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const isPending = createExpense.isPending || updateExpense.isPending

  const onSubmit = (formValues) => {
    if (!isEditing && needsBranchField && !formValues.branch_uuid) {
      setError('branch_uuid', { message: 'Choose which branch this expense belongs to' })
      return
    }

    // An expense stays with the branch it was logged against — only a new
    // one (while viewing "All branches") carries a branch choice.
    const { branch_uuid: _branch, ...editable } = formValues
    const values = isEditing ? editable : withBranch(formValues)
    const payload = receiptFile ? { ...values, receipt: receiptFile } : values
    const onError = (error) => {
      const message = applyApiErrors(error, setError)
      if (message) toast.error(isEditing ? 'Update failed' : 'Create failed', message)
    }

    if (isEditing) {
      updateExpense.mutate(
        { uuid: expense.uuid, values: payload },
        {
          onSuccess: () => {
            toast.success('Expense updated', `"${values.title}" has been saved.`)
            onClose()
          },
          onError,
        },
      )
    } else {
      createExpense.mutate(payload, {
        onSuccess: () => {
          toast.success('Expense logged', `"${values.title}" has been added.`)
          onClose()
        },
        onError,
      })
    }
  }

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Expense' : 'New Expense'}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={isPending}>Cancel</Button>
          <Button onClick={handleSubmit(onSubmit)} isLoading={isPending}>{isEditing ? 'Save changes' : 'Add expense'}</Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        {isEditing ? (
          expense.branch && (
            <p className="flex items-center gap-2 text-xs text-gray-500">Logged against <BranchBadge branch={expense.branch} /></p>
          )
        ) : (
          <BranchField error={errors.branch_uuid?.message} {...register('branch_uuid')} />
        )}

        <Input label="Expense Title" error={errors.title?.message} {...register('title')} />

        <div className="grid grid-cols-2 gap-4">
          <Select label="Category" options={CATEGORY_OPTIONS} error={errors.category?.message} {...register('category')} />
          <Input label="Amount (PKR)" type="number" step="0.01" min="0.01" error={errors.amount?.message} {...register('amount')} />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Input label="Date" type="date" error={errors.date?.message} {...register('date')} />
          <Select label="Payment Method" options={METHOD_OPTIONS} error={errors.payment_method?.message} {...register('payment_method')} />
        </div>

        <Textarea label="Description" rows={3} error={errors.description?.message} {...register('description')} />

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Receipt</label>
          <div className="flex items-center gap-3">
            {receiptPreview && isImagePreview(receiptPreview) ? (
              <img src={receiptPreview} alt="" className="h-14 w-14 rounded-lg border border-gray-200 object-cover" />
            ) : receiptPreview ? (
              <div className="flex h-14 w-14 items-center justify-center rounded-lg border border-dashed border-gray-300 bg-gray-50 text-gray-400">
                <Paperclip size={20} />
              </div>
            ) : null}
            <div className="flex flex-col gap-1.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,.pdf"
                onChange={handleReceiptChange}
                className="text-xs text-gray-500 file:mr-2 file:rounded-md file:border-0 file:bg-gray-100 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-gray-700 hover:file:bg-gray-200"
              />
              {receiptPreview && (
                <button type="button" onClick={clearReceipt} className="flex w-fit items-center gap-1 text-xs text-red-600 hover:underline">
                  <X size={12} /> Remove receipt
                </button>
              )}
            </div>
          </div>
        </div>
      </form>
    </Drawer>
  )
}
