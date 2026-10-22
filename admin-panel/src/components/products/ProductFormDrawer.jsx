import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ImagePlus, X } from 'lucide-react'
import { Drawer } from '@/components/ui/Drawer'
import { Button, Checkbox, Input, Textarea } from '@/components/ui'
import { BranchField } from '@/components/branches/BranchField'
import { useBranchFocus } from '@/hooks/useBranches'
import { useCreateProduct, useUpdateProduct } from '@/hooks/useProducts'
import { useToast } from '@/hooks/useToast'
import { applyApiErrors } from '@/utils/applyApiErrors'

// Numbers stay strings end-to-end, like the other forms (ServiceFormDrawer's
// schema comment): an empty field must stay empty rather than become 0.
const wholeNumber = (message) => z.string().refine((v) => v === '' || (Number.isInteger(Number(v)) && Number(v) >= 0), message)

const productSchema = z.object({
  branch_uuid: z.string(),
  name: z.string().trim().min(1, 'Name is required').max(255),
  sku: z.string().trim().max(64),
  description: z.string().max(2000),
  price: z.string().refine((v) => v !== '' && !isNaN(Number(v)) && Number(v) > 0, 'Enter a price above zero'),
  track_stock: z.boolean(),
  stock_quantity: wholeNumber('Enter a whole number of units'),
  low_stock_threshold: wholeNumber('Enter a whole number'),
  is_active: z.boolean(),
})

const emptyValues = {
  branch_uuid: '',
  name: '',
  sku: '',
  description: '',
  price: '',
  track_stock: true,
  stock_quantity: '0',
  low_stock_threshold: '',
  is_active: true,
}

function valuesFromProduct(product) {
  return {
    branch_uuid: product.branch?.uuid ?? '',
    name: product.name,
    sku: product.sku ?? '',
    description: product.description ?? '',
    price: String(product.price),
    track_stock: product.track_stock,
    stock_quantity: String(product.stock_quantity ?? 0),
    low_stock_threshold: product.low_stock_threshold !== null && product.low_stock_threshold !== undefined ? String(product.low_stock_threshold) : '',
    is_active: product.is_active,
  }
}

/**
 * Add or edit a product sold at the till. A product belongs to one branch —
 * the Super Admin picks it when adding (unless one is open in the top bar);
 * a Branch Admin's is always their own. What is on the shelf is typed once, as
 * the opening stock; after that it only moves through Restock / Adjust stock
 * (so every change is recorded), never by editing this form.
 */
export function ProductFormDrawer({ isOpen, onClose, product }) {
  const isEditing = Boolean(product)
  const createProduct = useCreateProduct()
  const updateProduct = useUpdateProduct()
  const toast = useToast()
  const { needsBranchField } = useBranchFocus()

  const [imageFile, setImageFile] = useState(null)
  const [imagePreview, setImagePreview] = useState(null)
  const fileInputRef = useRef(null)

  const {
    register,
    handleSubmit,
    setError,
    reset,
    watch,
    formState: { errors },
  } = useForm({ resolver: zodResolver(productSchema), defaultValues: emptyValues })

  const tracksStock = watch('track_stock')

  useEffect(() => {
    if (!isOpen) return
    reset(product ? valuesFromProduct(product) : emptyValues)
    setImageFile(null)
    setImagePreview(product?.image_url ?? null)
  }, [isOpen, product, reset])

  const handleImageChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setImageFile(file)
    setImagePreview(URL.createObjectURL(file))
  }

  const clearImage = () => {
    setImageFile(null)
    setImagePreview(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const isPending = createProduct.isPending || updateProduct.isPending

  const onSubmit = (values) => {
    if (!isEditing && needsBranchField && !values.branch_uuid) {
      setError('branch_uuid', { message: 'Choose which branch sells this product' })
      return
    }

    // The branch and the stock level are only sent when adding: afterwards
    // the product stays where it is and its stock changes through the ledger.
    const { branch_uuid: branchUuid, stock_quantity: stock, ...rest } = values
    const fields = isEditing ? rest : { ...rest, ...(needsBranchField ? { branch_uuid: branchUuid } : {}), ...(values.track_stock ? { stock_quantity: stock } : {}) }
    const payload = imageFile ? { ...fields, image: imageFile } : fields
    const onError = (error) => {
      const message = applyApiErrors(error, setError)
      if (message) toast.error(isEditing ? 'Update failed' : 'Create failed', message)
    }

    if (isEditing) {
      updateProduct.mutate(
        { uuid: product.uuid, values: payload },
        {
          onSuccess: () => {
            toast.success('Product updated', `"${values.name}" has been saved.`)
            onClose()
          },
          onError,
        },
      )
    } else {
      createProduct.mutate(payload, {
        onSuccess: () => {
          toast.success('Product added', `"${values.name}" can now be sold at the till.`)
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
      title={isEditing ? 'Edit Product' : 'New Product'}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit(onSubmit)} isLoading={isPending}>
            {isEditing ? 'Save changes' : 'Add product'}
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Picture</label>
          <div className="flex items-center gap-4">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed border-gray-300 bg-gray-50">
              {imagePreview ? <img src={imagePreview} alt="" className="h-full w-full object-cover" /> : <ImagePlus size={22} className="text-gray-300" />}
            </div>
            <div className="flex flex-col gap-1.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                className="text-xs text-gray-500 file:mr-2 file:rounded-md file:border-0 file:bg-gray-100 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-gray-700 hover:file:bg-gray-200"
              />
              {imagePreview && (
                <button type="button" onClick={clearImage} className="flex w-fit items-center gap-1 text-xs text-red-600 hover:underline">
                  <X size={12} /> Remove picture
                </button>
              )}
            </div>
          </div>
        </div>

        {isEditing ? (
          <p className="rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-600">
            Sold at <strong>{product.branch?.name ?? 'this branch'}</strong>. A product stays at the branch it was added to.
          </p>
        ) : (
          <BranchField helperText="The branch whose till sells it, at its own price and from its own shelf." error={errors.branch_uuid?.message} {...register('branch_uuid')} />
        )}

        <Input label="Name" placeholder="e.g. Nail stone" error={errors.name?.message} {...register('name')} />

        <div className="grid grid-cols-2 gap-4">
          <Input label="Price (PKR)" type="number" step="0.01" min="0" helperText="Per unit, charged at the till." error={errors.price?.message} {...register('price')} />
          <Input label="Code / SKU" helperText="Optional. Unique within the branch." error={errors.sku?.message} {...register('sku')} />
        </div>

        <Textarea label="Description" rows={2} error={errors.description?.message} {...register('description')} />

        <div className="space-y-3 rounded-lg border border-gray-200 p-4">
          <Checkbox label="Count stock for this product" {...register('track_stock')} />
          {tracksStock ? (
            <div className="grid grid-cols-2 gap-4">
              {isEditing ? (
                <div>
                  <span className="mb-1 block text-sm font-medium text-gray-700">In stock</span>
                  <p className="text-lg font-semibold text-gray-900">{product.stock_quantity}</p>
                  <p className="mt-0.5 text-xs text-gray-500">Change it with Restock / Adjust stock in the list.</p>
                </div>
              ) : (
                <Input label="Units in stock now" type="number" min="0" helperText="The opening stock." error={errors.stock_quantity?.message} {...register('stock_quantity')} />
              )}
              <Input label="Low-stock warning at" type="number" min="0" placeholder="5" helperText="Flagged at or below this many." error={errors.low_stock_threshold?.message} {...register('low_stock_threshold')} />
            </div>
          ) : (
            <p className="text-xs text-gray-500">Sold without counting units — it can always be added to a bill.</p>
          )}
        </div>

        <Checkbox label="On sale at the till" {...register('is_active')} />
      </form>
    </Drawer>
  )
}
