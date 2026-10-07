import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { offersApi } from '@/services/api/offers'

export const offerKeys = {
  all: ['offers'],
  list: (params) => [...offerKeys.all, 'list', params],
  trashed: (params) => [...offerKeys.all, 'trashed', params],
}

export function useOffersList(params) {
  return useQuery({
    queryKey: offerKeys.list(params),
    queryFn: () => offersApi.list(params),
    placeholderData: keepPreviousData,
  })
}

export function useTrashedOffers(params) {
  return useQuery({
    queryKey: offerKeys.trashed(params),
    queryFn: () => offersApi.trashed(params),
    placeholderData: keepPreviousData,
  })
}

function useInvalidateOffers() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: offerKeys.all })
}

export function useCreateOffer() {
  const invalidate = useInvalidateOffers()
  return useMutation({ mutationFn: offersApi.create, onSuccess: invalidate })
}

export function useUpdateOffer() {
  const invalidate = useInvalidateOffers()
  return useMutation({
    mutationFn: ({ uuid, values }) => offersApi.update(uuid, values),
    onSuccess: invalidate,
  })
}

export function useDeleteOffer() {
  const invalidate = useInvalidateOffers()
  return useMutation({ mutationFn: offersApi.destroy, onSuccess: invalidate })
}

export function useRestoreOffer() {
  const invalidate = useInvalidateOffers()
  return useMutation({ mutationFn: offersApi.restore, onSuccess: invalidate })
}

export function useDuplicateOffer() {
  const invalidate = useInvalidateOffers()
  return useMutation({ mutationFn: offersApi.duplicate, onSuccess: invalidate })
}

export function useActivateOffer() {
  const invalidate = useInvalidateOffers()
  return useMutation({ mutationFn: offersApi.activate, onSuccess: invalidate })
}

export function useDeactivateOffer() {
  const invalidate = useInvalidateOffers()
  return useMutation({ mutationFn: offersApi.deactivate, onSuccess: invalidate })
}
