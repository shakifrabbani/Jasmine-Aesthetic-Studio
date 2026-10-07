import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { galleryApi } from '@/services/api/gallery'

export const galleryKeys = {
  all: ['gallery'],
  list: (params) => [...galleryKeys.all, 'list', params],
  trashed: (params) => [...galleryKeys.all, 'trashed', params],
  categories: () => [...galleryKeys.all, 'categories'],
}

export function useGalleryList(params) {
  return useQuery({
    queryKey: galleryKeys.list(params),
    queryFn: () => galleryApi.list(params),
    placeholderData: keepPreviousData,
  })
}

export function useTrashedGallery(params) {
  return useQuery({
    queryKey: galleryKeys.trashed(params),
    queryFn: () => galleryApi.trashed(params),
    placeholderData: keepPreviousData,
  })
}

export function useGalleryCategories() {
  return useQuery({ queryKey: galleryKeys.categories(), queryFn: galleryApi.categories })
}

function useInvalidateGallery() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: galleryKeys.all })
}

export function useCreateGalleryItem() {
  const invalidate = useInvalidateGallery()
  return useMutation({ mutationFn: galleryApi.create, onSuccess: invalidate })
}

export function useBulkUploadGallery() {
  const invalidate = useInvalidateGallery()
  return useMutation({ mutationFn: galleryApi.bulkUpload, onSuccess: invalidate })
}

export function useUpdateGalleryItem() {
  const invalidate = useInvalidateGallery()
  return useMutation({
    mutationFn: ({ uuid, values }) => galleryApi.update(uuid, values),
    onSuccess: invalidate,
  })
}

export function useDeleteGalleryItem() {
  const invalidate = useInvalidateGallery()
  return useMutation({ mutationFn: galleryApi.destroy, onSuccess: invalidate })
}

export function useRestoreGalleryItem() {
  const invalidate = useInvalidateGallery()
  return useMutation({ mutationFn: galleryApi.restore, onSuccess: invalidate })
}

export function useReorderGallery() {
  const invalidate = useInvalidateGallery()
  return useMutation({ mutationFn: galleryApi.reorder, onSuccess: invalidate })
}
