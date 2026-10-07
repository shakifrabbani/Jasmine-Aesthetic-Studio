import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { testimonialsApi } from '@/services/api/testimonials'

export const testimonialKeys = {
  all: ['testimonials'],
  list: (params) => [...testimonialKeys.all, 'list', params],
}

export function useTestimonialsList(params) {
  return useQuery({
    queryKey: testimonialKeys.list(params),
    queryFn: () => testimonialsApi.list(params),
    placeholderData: keepPreviousData,
  })
}

export function useTrashedTestimonials(params) {
  return useQuery({
    queryKey: [...testimonialKeys.all, 'trashed', params],
    queryFn: () => testimonialsApi.trashed(params),
    placeholderData: keepPreviousData,
  })
}

function useInvalidateTestimonials() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: testimonialKeys.all })
}

export function useCreateTestimonial() {
  const invalidate = useInvalidateTestimonials()
  return useMutation({ mutationFn: testimonialsApi.create, onSuccess: invalidate })
}

export function useUpdateTestimonial() {
  const invalidate = useInvalidateTestimonials()
  return useMutation({
    mutationFn: ({ uuid, values }) => testimonialsApi.update(uuid, values),
    onSuccess: invalidate,
  })
}

export function useUpdateTestimonialStatus() {
  const invalidate = useInvalidateTestimonials()
  return useMutation({
    mutationFn: ({ uuid, status }) => testimonialsApi.updateStatus(uuid, status),
    onSuccess: invalidate,
  })
}

export function useDeleteTestimonial() {
  const invalidate = useInvalidateTestimonials()
  return useMutation({ mutationFn: testimonialsApi.destroy, onSuccess: invalidate })
}

export function useRestoreTestimonial() {
  const invalidate = useInvalidateTestimonials()
  return useMutation({ mutationFn: testimonialsApi.restore, onSuccess: invalidate })
}

export function usePublishTestimonial() {
  const invalidate = useInvalidateTestimonials()
  return useMutation({ mutationFn: testimonialsApi.publish, onSuccess: invalidate })
}

export function useUnpublishTestimonial() {
  const invalidate = useInvalidateTestimonials()
  return useMutation({ mutationFn: testimonialsApi.unpublish, onSuccess: invalidate })
}

export function useReorderTestimonials() {
  const invalidate = useInvalidateTestimonials()
  return useMutation({ mutationFn: testimonialsApi.reorder, onSuccess: invalidate })
}
