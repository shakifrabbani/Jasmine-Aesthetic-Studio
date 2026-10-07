import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { websiteSettingsApi } from '@/services/api/websiteSettings'

const KEY = ['website-settings']

export function useWebsiteSettings() {
  return useQuery({ queryKey: KEY, queryFn: websiteSettingsApi.show })
}

export function useUpdateWebsiteSettings() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: websiteSettingsApi.update,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  })
}
