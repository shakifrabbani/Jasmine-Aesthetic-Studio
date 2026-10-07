import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { reviewsApi } from '@/services/api/reviews'

export const reviewKeys = {
  all: ['reviews'],
  list: (params) => [...reviewKeys.all, 'list', params],
  trashed: (params) => [...reviewKeys.all, 'trashed', params],
}

export function useReviewsList(params) {
  return useQuery({
    queryKey: reviewKeys.list(params),
    queryFn: () => reviewsApi.list(params),
    placeholderData: keepPreviousData,
  })
}

export function useTrashedReviews(params) {
  return useQuery({
    queryKey: reviewKeys.trashed(params),
    queryFn: () => reviewsApi.trashed(params),
    placeholderData: keepPreviousData,
  })
}

function useInvalidateReviews() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: reviewKeys.all })
}

export function useUpdateReviewStatus() {
  const invalidate = useInvalidateReviews()
  return useMutation({
    mutationFn: ({ uuid, status }) => reviewsApi.updateStatus(uuid, status),
    onSuccess: invalidate,
  })
}

export function useHideReview() {
  const invalidate = useInvalidateReviews()
  return useMutation({ mutationFn: reviewsApi.hide, onSuccess: invalidate })
}

export function useReplyToReview() {
  const invalidate = useInvalidateReviews()
  return useMutation({
    mutationFn: ({ uuid, reply }) => reviewsApi.reply(uuid, reply),
    onSuccess: invalidate,
  })
}

export function useDeleteReview() {
  const invalidate = useInvalidateReviews()
  return useMutation({ mutationFn: reviewsApi.destroy, onSuccess: invalidate })
}

export function useRestoreReview() {
  const invalidate = useInvalidateReviews()
  return useMutation({ mutationFn: reviewsApi.restore, onSuccess: invalidate })
}
