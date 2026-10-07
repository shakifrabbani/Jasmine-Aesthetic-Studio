import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { homepageSectionsApi } from '@/services/api/homepageSections'

const KEY = ['homepage-sections']

export function useHomepageSections() {
  return useQuery({ queryKey: KEY, queryFn: homepageSectionsApi.list })
}

export function useUpdateHomepageSection() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ sectionKey, values }) => homepageSectionsApi.update(sectionKey, values),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  })
}
