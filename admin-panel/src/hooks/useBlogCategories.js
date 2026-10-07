import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { blogCategoriesApi } from '@/services/api/blogCategories'

export const blogCategoryKeys = {
  all: ['blog-categories'],
  list: (params) => [...blogCategoryKeys.all, 'list', params],
  trashed: (params) => [...blogCategoryKeys.all, 'trashed', params],
}

export function useBlogCategoriesList(params) {
  return useQuery({
    queryKey: blogCategoryKeys.list(params),
    queryFn: () => blogCategoriesApi.list(params),
    placeholderData: keepPreviousData,
  })
}

export function useTrashedBlogCategories(params) {
  return useQuery({
    queryKey: blogCategoryKeys.trashed(params),
    queryFn: () => blogCategoriesApi.trashed(params),
    placeholderData: keepPreviousData,
  })
}

function useInvalidateBlogCategories() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: blogCategoryKeys.all })
}

export function useCreateBlogCategory() {
  const invalidate = useInvalidateBlogCategories()
  return useMutation({ mutationFn: blogCategoriesApi.create, onSuccess: invalidate })
}

export function useUpdateBlogCategory() {
  const invalidate = useInvalidateBlogCategories()
  return useMutation({
    mutationFn: ({ uuid, values }) => blogCategoriesApi.update(uuid, values),
    onSuccess: invalidate,
  })
}

export function useDeleteBlogCategory() {
  const invalidate = useInvalidateBlogCategories()
  return useMutation({ mutationFn: blogCategoriesApi.destroy, onSuccess: invalidate })
}

export function useRestoreBlogCategory() {
  const invalidate = useInvalidateBlogCategories()
  return useMutation({ mutationFn: blogCategoriesApi.restore, onSuccess: invalidate })
}
