import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { faqsApi } from '@/services/api/faqs'

export const faqKeys = {
  all: ['faqs'],
  list: (params) => [...faqKeys.all, 'list', params],
  trashed: (params) => [...faqKeys.all, 'trashed', params],
}

export function useFaqsList(params) {
  return useQuery({
    queryKey: faqKeys.list(params),
    queryFn: () => faqsApi.list(params),
    placeholderData: keepPreviousData,
  })
}

export function useTrashedFaqs(params) {
  return useQuery({
    queryKey: faqKeys.trashed(params),
    queryFn: () => faqsApi.trashed(params),
    placeholderData: keepPreviousData,
  })
}

function useInvalidateFaqs() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: faqKeys.all })
}

export function useCreateFaq() {
  const invalidate = useInvalidateFaqs()
  return useMutation({ mutationFn: faqsApi.create, onSuccess: invalidate })
}

export function useUpdateFaq() {
  const invalidate = useInvalidateFaqs()
  return useMutation({
    mutationFn: ({ uuid, values }) => faqsApi.update(uuid, values),
    onSuccess: invalidate,
  })
}

export function useDeleteFaq() {
  const invalidate = useInvalidateFaqs()
  return useMutation({ mutationFn: faqsApi.destroy, onSuccess: invalidate })
}

export function useRestoreFaq() {
  const invalidate = useInvalidateFaqs()
  return useMutation({ mutationFn: faqsApi.restore, onSuccess: invalidate })
}

export function useReorderFaqs() {
  const invalidate = useInvalidateFaqs()
  return useMutation({ mutationFn: faqsApi.reorder, onSuccess: invalidate })
}
