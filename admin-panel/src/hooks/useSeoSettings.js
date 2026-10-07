import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { seoSettingsApi } from '@/services/api/seoSettings'

const KEY = ['seo-settings']

export function useSeoSettings() {
  return useQuery({ queryKey: KEY, queryFn: seoSettingsApi.show })
}

export function useUpdateSeoSettings() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: seoSettingsApi.update,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  })
}
