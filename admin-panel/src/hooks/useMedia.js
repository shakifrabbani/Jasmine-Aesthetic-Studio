import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { mediaApi } from '@/services/api/media'
import { mediaFolderKeys } from '@/hooks/useMediaFolders'

export const mediaKeys = {
  all: ['media'],
  list: (params) => [...mediaKeys.all, 'list', params],
  trashed: (params) => [...mediaKeys.all, 'trashed', params],
}

export function useMediaList(params) {
  return useQuery({
    queryKey: mediaKeys.list(params),
    queryFn: () => mediaApi.list(params),
    placeholderData: keepPreviousData,
  })
}

export function useTrashedMedia(params) {
  return useQuery({
    queryKey: mediaKeys.trashed(params),
    queryFn: () => mediaApi.trashed(params),
    placeholderData: keepPreviousData,
  })
}

// Uploading/deleting/moving media changes a folder's media_count, so these
// mutations invalidate both — not just the media list itself.
function useInvalidateMedia() {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: mediaKeys.all })
    queryClient.invalidateQueries({ queryKey: mediaFolderKeys.all })
  }
}

export function useUploadMedia() {
  const invalidate = useInvalidateMedia()
  return useMutation({
    mutationFn: ({ file, folderUuid }) => mediaApi.upload(file, folderUuid),
    onSuccess: invalidate,
  })
}

export function useUploadMultipleMedia() {
  const invalidate = useInvalidateMedia()
  return useMutation({
    mutationFn: ({ files, folderUuid }) => mediaApi.uploadMultiple(files, folderUuid),
    onSuccess: invalidate,
  })
}

export function useUpdateMedia() {
  const invalidate = useInvalidateMedia()
  return useMutation({
    mutationFn: ({ uuid, values }) => mediaApi.update(uuid, values),
    onSuccess: invalidate,
  })
}

export function useDeleteMedia() {
  const invalidate = useInvalidateMedia()
  return useMutation({ mutationFn: mediaApi.destroy, onSuccess: invalidate })
}

export function useRestoreMedia() {
  const invalidate = useInvalidateMedia()
  return useMutation({ mutationFn: mediaApi.restore, onSuccess: invalidate })
}
