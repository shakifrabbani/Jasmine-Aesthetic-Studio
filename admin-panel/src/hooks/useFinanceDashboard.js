import { useQuery } from '@tanstack/react-query'
import { financeDashboardApi } from '@/services/api/financeDashboard'

export const financeDashboardKeys = {
  all: ['finance'],
  stats: () => [...financeDashboardKeys.all, 'stats'],
  revenueChart: (months) => [...financeDashboardKeys.all, 'revenue-chart', months],
  expenseChart: (months) => [...financeDashboardKeys.all, 'expense-chart', months],
  profitChart: (months) => [...financeDashboardKeys.all, 'profit-chart', months],
  appointmentChart: (months) => [...financeDashboardKeys.all, 'appointment-chart', months],
  popularServices: (limit) => [...financeDashboardKeys.all, 'popular-services', limit],
  staffPerformance: (limit) => [...financeDashboardKeys.all, 'staff-performance', limit],
}

export function useFinanceStats() {
  return useQuery({ queryKey: financeDashboardKeys.stats(), queryFn: financeDashboardApi.stats })
}

export function useFinanceRevenueChart(months = 12) {
  return useQuery({ queryKey: financeDashboardKeys.revenueChart(months), queryFn: () => financeDashboardApi.revenueChart(months) })
}

export function useFinanceExpenseChart(months = 12) {
  return useQuery({ queryKey: financeDashboardKeys.expenseChart(months), queryFn: () => financeDashboardApi.expenseChart(months) })
}

export function useFinanceProfitChart(months = 12) {
  return useQuery({ queryKey: financeDashboardKeys.profitChart(months), queryFn: () => financeDashboardApi.profitChart(months) })
}

export function useFinanceAppointmentChart(months = 12) {
  return useQuery({ queryKey: financeDashboardKeys.appointmentChart(months), queryFn: () => financeDashboardApi.appointmentChart(months) })
}

export function useFinancePopularServices(limit = 8) {
  return useQuery({ queryKey: financeDashboardKeys.popularServices(limit), queryFn: () => financeDashboardApi.popularServices(limit) })
}

export function useFinanceStaffPerformance(limit = 8) {
  return useQuery({ queryKey: financeDashboardKeys.staffPerformance(limit), queryFn: () => financeDashboardApi.staffPerformance(limit) })
}
