import { useMutation, useQuery } from '@tanstack/react-query'
import { reportsApi } from '@/services/api/reports'

export function useReport(type, filters, enabled = true) {
  return useQuery({
    queryKey: ['reports', type, filters],
    queryFn: () => reportsApi.show(type, filters),
    enabled: Boolean(type) && enabled,
  })
}

export function useExportReport() {
  return useMutation({ mutationFn: ({ type, format, filters }) => reportsApi.export(type, format, filters) })
}
