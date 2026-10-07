import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { heroSlidesApi } from '@/services/api/heroSlides'

export const heroSlideKeys = {
  all: ['hero-slides'],
  list: (params) => [...heroSlideKeys.all, 'list', params],
}

export function useHeroSlidesList(params) {
  return useQuery({
    queryKey: heroSlideKeys.list(params),
    queryFn: () => heroSlidesApi.list(params),
    placeholderData: keepPreviousData,
  })
}

export function useTrashedHeroSlides(params) {
  return useQuery({
    queryKey: [...heroSlideKeys.all, 'trashed', params],
    queryFn: () => heroSlidesApi.trashed(params),
    placeholderData: keepPreviousData,
  })
}

function useInvalidateHeroSlides() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: heroSlideKeys.all })
}

export function useCreateHeroSlide() {
  const invalidate = useInvalidateHeroSlides()
  return useMutation({ mutationFn: heroSlidesApi.create, onSuccess: invalidate })
}

export function useUpdateHeroSlide() {
  const invalidate = useInvalidateHeroSlides()
  return useMutation({
    mutationFn: ({ uuid, values }) => heroSlidesApi.update(uuid, values),
    onSuccess: invalidate,
  })
}

export function useDeleteHeroSlide() {
  const invalidate = useInvalidateHeroSlides()
  return useMutation({ mutationFn: heroSlidesApi.destroy, onSuccess: invalidate })
}

export function useRestoreHeroSlide() {
  const invalidate = useInvalidateHeroSlides()
  return useMutation({ mutationFn: heroSlidesApi.restore, onSuccess: invalidate })
}

export function useActivateHeroSlide() {
  const invalidate = useInvalidateHeroSlides()
  return useMutation({ mutationFn: heroSlidesApi.activate, onSuccess: invalidate })
}

export function useDeactivateHeroSlide() {
  const invalidate = useInvalidateHeroSlides()
  return useMutation({ mutationFn: heroSlidesApi.deactivate, onSuccess: invalidate })
}

export function useReorderHeroSlides() {
  const invalidate = useInvalidateHeroSlides()
  return useMutation({ mutationFn: heroSlidesApi.reorder, onSuccess: invalidate })
}
