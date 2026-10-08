import { useQuery } from '@tanstack/react-query'
import { kioskApi } from '@/services/api/kiosk'

export const kioskKeys = {
  all: ['kiosk'],
  stats: () => [...kioskKeys.all, 'stats'],
  // The branch is in the key so switching branches never flashes the last one's figures.
  dashboard: (days, branchUuid) => [...kioskKeys.all, 'dashboard', days, branchUuid ?? 'all'],
}

export function useKioskStats(options = {}) {
  return useQuery({ queryKey: kioskKeys.stats(), queryFn: kioskApi.stats, ...options })
}

export function usePosDashboard(days = 14, branchUuid = null, options = {}) {
  return useQuery({ queryKey: kioskKeys.dashboard(days, branchUuid), queryFn: () => kioskApi.dashboard(days), ...options })
}
