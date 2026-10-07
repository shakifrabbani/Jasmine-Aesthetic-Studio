import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { aboutContentApi } from '@/services/api/aboutContent'

const KEY = ['about-content']

export function useAboutContent() {
  return useQuery({ queryKey: KEY, queryFn: aboutContentApi.show })
}

export function useUpdateAboutContent() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ values, newImages, removeImages }) => aboutContentApi.update(values, newImages, removeImages),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  })
}
