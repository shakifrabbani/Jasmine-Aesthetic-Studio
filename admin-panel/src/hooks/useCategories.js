import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { categoriesApi } from '@/services/api/categories'

export const categoryKeys = {
  all: ['categories'],
  list: (params) => [...categoryKeys.all, 'list', params],
}

export function useCategoriesList(params) {
  return useQuery({
    queryKey: categoryKeys.list(params),
    queryFn: () => categoriesApi.list(params),
    placeholderData: keepPreviousData,
  })
}

function useInvalidateCategories() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: categoryKeys.all })
}

export function useCreateCategory() {
  const invalidate = useInvalidateCategories()
  return useMutation({ mutationFn: categoriesApi.create, onSuccess: invalidate })
}

export function useUpdateCategory() {
  const invalidate = useInvalidateCategories()
  return useMutation({
    mutationFn: ({ uuid, values }) => categoriesApi.update(uuid, values),
    onSuccess: invalidate,
  })
}

export function useDeleteCategory() {
  const invalidate = useInvalidateCategories()
  return useMutation({ mutationFn: categoriesApi.destroy, onSuccess: invalidate })
}

export function useBulkCategoryStatus() {
  const invalidate = useInvalidateCategories()
  return useMutation({ mutationFn: ({ uuids, status }) => categoriesApi.bulkUpdateStatus(uuids, status), onSuccess: invalidate })
}

export function useBulkDeleteCategories() {
  const invalidate = useInvalidateCategories()
  return useMutation({ mutationFn: categoriesApi.bulkDelete, onSuccess: invalidate })
}
