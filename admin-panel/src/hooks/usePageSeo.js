import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { pageSeoApi } from '@/services/api/pageSeo'

const KEY = ['page-seo']

export function usePageSeoList() {
  return useQuery({ queryKey: KEY, queryFn: pageSeoApi.list })
}

export function useUpdatePageSeo() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ pageKey, values }) => pageSeoApi.update(pageKey, values),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  })
}
