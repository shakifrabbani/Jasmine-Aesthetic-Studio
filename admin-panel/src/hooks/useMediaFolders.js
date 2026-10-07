import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { mediaFoldersApi } from '@/services/api/mediaFolders'

export const mediaFolderKeys = {
  all: ['media-folders'],
}

export function useMediaFoldersList() {
  return useQuery({ queryKey: mediaFolderKeys.all, queryFn: mediaFoldersApi.list })
}

function useInvalidateMediaFolders() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: mediaFolderKeys.all })
}

export function useCreateMediaFolder() {
  const invalidate = useInvalidateMediaFolders()
  return useMutation({ mutationFn: mediaFoldersApi.create, onSuccess: invalidate })
}

export function useUpdateMediaFolder() {
  const invalidate = useInvalidateMediaFolders()
  return useMutation({
    mutationFn: ({ uuid, values }) => mediaFoldersApi.update(uuid, values),
    onSuccess: invalidate,
  })
}

export function useDeleteMediaFolder() {
  const invalidate = useInvalidateMediaFolders()
  return useMutation({ mutationFn: mediaFoldersApi.destroy, onSuccess: invalidate })
}
