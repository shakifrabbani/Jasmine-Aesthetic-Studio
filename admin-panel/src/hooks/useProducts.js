import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { productsApi } from '@/services/api/products'

export const productKeys = {
  all: ['products'],
  list: (params) => [...productKeys.all, 'list', params],
  movements: (uuid, params) => [...productKeys.all, uuid, 'movements', params],
}

export function useProductsList(params) {
  return useQuery({
    queryKey: productKeys.list(params),
    queryFn: () => productsApi.list(params),
    placeholderData: keepPreviousData,
  })
}

function useInvalidateProducts() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: productKeys.all })
}

export function useCreateProduct() {
  const invalidate = useInvalidateProducts()
  return useMutation({ mutationFn: productsApi.create, onSuccess: invalidate })
}

export function useUpdateProduct() {
  const invalidate = useInvalidateProducts()
  return useMutation({ mutationFn: ({ uuid, values }) => productsApi.update(uuid, values), onSuccess: invalidate })
}

export function useDeleteProduct() {
  const invalidate = useInvalidateProducts()
  return useMutation({ mutationFn: productsApi.destroy, onSuccess: invalidate })
}

/** Restock / correct a product's stock; the list and the history both refresh. */
export function useAdjustStock() {
  const invalidate = useInvalidateProducts()
  return useMutation({ mutationFn: ({ uuid, values }) => productsApi.adjustStock(uuid, values), onSuccess: invalidate })
}

export function useStockMovements(uuid, params, enabled = true) {
  return useQuery({
    queryKey: productKeys.movements(uuid, params),
    queryFn: () => productsApi.movements(uuid, params),
    enabled: Boolean(uuid) && enabled,
    placeholderData: keepPreviousData,
  })
}
