import { useQuery } from '@tanstack/react-query'
import { kioskApi } from '@/services/api/kiosk'

export const kioskKeys = {
  all: ['kiosk'],
  stats: () => [...kioskKeys.all, 'stats'],
}

export function useKioskStats(options = {}) {
  return useQuery({ queryKey: kioskKeys.stats(), queryFn: kioskApi.stats, ...options })
}
