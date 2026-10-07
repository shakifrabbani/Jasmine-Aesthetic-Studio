import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { blogTagsApi } from '@/services/api/blogTags'

export const blogTagKeys = {
  all: ['blog-tags'],
  allUnpaginated: () => [...blogTagKeys.all, 'all'],
}

export function useAllBlogTags() {
  return useQuery({ queryKey: blogTagKeys.allUnpaginated(), queryFn: blogTagsApi.all })
}

function useInvalidateBlogTags() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: blogTagKeys.all })
}

export function useCreateBlogTag() {
  const invalidate = useInvalidateBlogTags()
  return useMutation({ mutationFn: blogTagsApi.create, onSuccess: invalidate })
}

export function useDeleteBlogTag() {
  const invalidate = useInvalidateBlogTags()
  return useMutation({ mutationFn: blogTagsApi.destroy, onSuccess: invalidate })
}
