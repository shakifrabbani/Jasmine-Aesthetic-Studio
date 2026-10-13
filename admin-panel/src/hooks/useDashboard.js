import { useQuery } from '@tanstack/react-query'
import { dashboardApi } from '@/services/api/dashboard'

/**
 * One hook per panel so each section loads, caches and errors independently —
 * a slow calendar query never blocks the stat cards from rendering.
 */
export const dashboardKeys = {
  all: ['dashboard'],
  stats: () => [...dashboardKeys.all, 'stats'],
  revenue: (months) => [...dashboardKeys.all, 'revenue', months],
  paymentMethods: () => [...dashboardKeys.all, 'payment-methods'],
  recentCustomers: (limit) => [...dashboardKeys.all, 'recent-customers', limit],
  recentBookings: (limit) => [...dashboardKeys.all, 'recent-bookings', limit],
  activities: (limit) => [...dashboardKeys.all, 'activities', limit],
  calendar: (year, month) => [...dashboardKeys.all, 'calendar', year, month],
}

export function useDashboardStats() {
  return useQuery({
    refetchInterval: 30000, queryKey: dashboardKeys.stats(), queryFn: dashboardApi.stats })
}

export function useRevenueChart(months = 12) {
  return useQuery({
    refetchInterval: 30000,
    queryKey: dashboardKeys.revenue(months),
    queryFn: () => dashboardApi.revenue(months),
  })
}

export function usePaymentMethodBreakdown() {
  return useQuery({
    refetchInterval: 30000, queryKey: dashboardKeys.paymentMethods(), queryFn: dashboardApi.paymentMethods })
}

export function useRecentCustomers(limit = 5) {
  return useQuery({
    refetchInterval: 30000,
    queryKey: dashboardKeys.recentCustomers(limit),
    queryFn: () => dashboardApi.recentCustomers(limit),
  })
}

export function useRecentBookings(limit = 5) {
  return useQuery({
    refetchInterval: 30000,
    queryKey: dashboardKeys.recentBookings(limit),
    queryFn: () => dashboardApi.recentBookings(limit),
  })
}

export function useRecentActivities(limit = 8) {
  return useQuery({
    refetchInterval: 30000,
    queryKey: dashboardKeys.activities(limit),
    queryFn: () => dashboardApi.activities(limit),
  })
}

export function useCalendar(year, month) {
  return useQuery({
    refetchInterval: 30000,
    queryKey: dashboardKeys.calendar(year, month),
    queryFn: () => dashboardApi.calendar({ year, month }),
  })
}
