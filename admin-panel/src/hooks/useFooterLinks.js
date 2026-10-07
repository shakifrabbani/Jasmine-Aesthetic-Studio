import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { footerLinksApi } from '@/services/api/footerLinks'

export const footerLinkKeys = {
  all: ['footer-links'],
  list: (params) => [...footerLinkKeys.all, 'list', params],
}

export function useFooterLinksList(params) {
  return useQuery({
    queryKey: footerLinkKeys.list(params),
    queryFn: () => footerLinksApi.list(params),
    placeholderData: keepPreviousData,
  })
}

export function useTrashedFooterLinks(params) {
  return useQuery({
    queryKey: [...footerLinkKeys.all, 'trashed', params],
    queryFn: () => footerLinksApi.trashed(params),
    placeholderData: keepPreviousData,
  })
}

function useInvalidateFooterLinks() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: footerLinkKeys.all })
}

export function useCreateFooterLink() {
  const invalidate = useInvalidateFooterLinks()
  return useMutation({ mutationFn: footerLinksApi.create, onSuccess: invalidate })
}

export function useUpdateFooterLink() {
  const invalidate = useInvalidateFooterLinks()
  return useMutation({
    mutationFn: ({ uuid, values }) => footerLinksApi.update(uuid, values),
    onSuccess: invalidate,
  })
}

export function useDeleteFooterLink() {
  const invalidate = useInvalidateFooterLinks()
  return useMutation({ mutationFn: footerLinksApi.destroy, onSuccess: invalidate })
}

export function useRestoreFooterLink() {
  const invalidate = useInvalidateFooterLinks()
  return useMutation({ mutationFn: footerLinksApi.restore, onSuccess: invalidate })
}

export function useReorderFooterLinks() {
  const invalidate = useInvalidateFooterLinks()
  return useMutation({ mutationFn: footerLinksApi.reorder, onSuccess: invalidate })
}
