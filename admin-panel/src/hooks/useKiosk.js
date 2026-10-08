import { useQuery } from '@tanstack/react-query'
import { kioskApi } from '@/services/api/kiosk'

export const kioskKeys = {
  all: ['kiosk'],
  stats: () => [...kioskKeys.all, 'stats'],
  dashboard: (days) => [...kioskKeys.all, 'dashboard', days],
}

export function useKioskStats(options = {}) {
  return useQuery({ queryKey: kioskKeys.stats(), queryFn: kioskApi.stats, ...options })
}

export function usePosDashboard(days = 14, options = {}) {
  return useQuery({ queryKey: kioskKeys.dashboard(days), queryFn: () => kioskApi.dashboard(days), ...options })
}
