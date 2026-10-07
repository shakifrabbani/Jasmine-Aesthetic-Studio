import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { blogPostsApi } from '@/services/api/blogPosts'

export const blogPostKeys = {
  all: ['blog-posts'],
  list: (params) => [...blogPostKeys.all, 'list', params],
  trashed: (params) => [...blogPostKeys.all, 'trashed', params],
}

export function useBlogPostsList(params) {
  return useQuery({
    queryKey: blogPostKeys.list(params),
    queryFn: () => blogPostsApi.list(params),
    placeholderData: keepPreviousData,
  })
}

export function useTrashedBlogPosts(params) {
  return useQuery({
    queryKey: blogPostKeys.trashed(params),
    queryFn: () => blogPostsApi.trashed(params),
    placeholderData: keepPreviousData,
  })
}

function useInvalidateBlogPosts() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: blogPostKeys.all })
}

export function useCreateBlogPost() {
  const invalidate = useInvalidateBlogPosts()
  return useMutation({ mutationFn: blogPostsApi.create, onSuccess: invalidate })
}

export function useUpdateBlogPost() {
  const invalidate = useInvalidateBlogPosts()
  return useMutation({
    mutationFn: ({ uuid, values }) => blogPostsApi.update(uuid, values),
    onSuccess: invalidate,
  })
}

export function useDeleteBlogPost() {
  const invalidate = useInvalidateBlogPosts()
  return useMutation({ mutationFn: blogPostsApi.destroy, onSuccess: invalidate })
}

export function useRestoreBlogPost() {
  const invalidate = useInvalidateBlogPosts()
  return useMutation({ mutationFn: blogPostsApi.restore, onSuccess: invalidate })
}

export function useReorderBlogPosts() {
  const invalidate = useInvalidateBlogPosts()
  return useMutation({ mutationFn: blogPostsApi.reorder, onSuccess: invalidate })
}
