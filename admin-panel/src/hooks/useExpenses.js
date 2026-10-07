import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { expensesApi } from '@/services/api/expenses'

export const expenseKeys = {
  all: ['expenses'],
  list: (params) => [...expenseKeys.all, 'list', params],
  trashed: (params) => [...expenseKeys.all, 'trashed', params],
}

export function useExpensesList(params) {
  return useQuery({
    queryKey: expenseKeys.list(params),
    queryFn: () => expensesApi.list(params),
    placeholderData: keepPreviousData,
  })
}

export function useTrashedExpenses(params) {
  return useQuery({
    queryKey: expenseKeys.trashed(params),
    queryFn: () => expensesApi.trashed(params),
    placeholderData: keepPreviousData,
  })
}

function useInvalidateExpenses() {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: expenseKeys.all })
    queryClient.invalidateQueries({ queryKey: ['finance'] })
  }
}

export function useCreateExpense() {
  const invalidate = useInvalidateExpenses()
  return useMutation({ mutationFn: expensesApi.create, onSuccess: invalidate })
}

export function useUpdateExpense() {
  const invalidate = useInvalidateExpenses()
  return useMutation({
    mutationFn: ({ uuid, values }) => expensesApi.update(uuid, values),
    onSuccess: invalidate,
  })
}

export function useDeleteExpense() {
  const invalidate = useInvalidateExpenses()
  return useMutation({ mutationFn: expensesApi.destroy, onSuccess: invalidate })
}

export function useRestoreExpense() {
  const invalidate = useInvalidateExpenses()
  return useMutation({ mutationFn: expensesApi.restore, onSuccess: invalidate })
}

export function useExportExpensesCsv() {
  return useMutation({ mutationFn: (params) => expensesApi.exportCsv(params) })
}
