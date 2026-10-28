import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { payrollApi } from '@/services/api/payroll'
import { staffKeys } from '@/hooks/useStaff'

export const payrollKeys = {
  all: ['payroll'],
  list: (params) => [...payrollKeys.all, 'list', params],
  detail: (uuid) => [...payrollKeys.all, 'detail', uuid],
  preview: (params) => [...payrollKeys.all, 'preview', params],
  report: (params) => [...payrollKeys.all, 'report', params],
  advances: (params) => [...payrollKeys.all, 'advances', params],
  adjustments: (params) => [...payrollKeys.all, 'adjustments', params],
  profile: (staffUuid) => [...payrollKeys.all, 'profile', staffUuid],
}

/** Money moves between payrolls, payments, advances, adjustments and reports — refresh the lot on any change. */
function useInvalidatePayroll() {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: payrollKeys.all })
    // Salary payments are expenses (category "salaries"), so the finance screens move too.
    queryClient.invalidateQueries({ queryKey: ['expenses'] })
    queryClient.invalidateQueries({ queryKey: ['finance'] })
  }
}

export function usePayrollList(params) {
  return useQuery({ queryKey: payrollKeys.list(params), queryFn: () => payrollApi.list(params), placeholderData: keepPreviousData })
}

export function usePayrollDetail(uuid) {
  return useQuery({ queryKey: payrollKeys.detail(uuid), queryFn: () => payrollApi.show(uuid), enabled: Boolean(uuid) })
}

export function usePayrollPreview(params, enabled) {
  return useQuery({ queryKey: payrollKeys.preview(params), queryFn: () => payrollApi.preview(params), enabled: Boolean(enabled), retry: false })
}

export function usePayrollReport(params) {
  return useQuery({ queryKey: payrollKeys.report(params), queryFn: () => payrollApi.report(params), placeholderData: keepPreviousData })
}

export function useGeneratePayroll() {
  const invalidate = useInvalidatePayroll()
  return useMutation({ mutationFn: payrollApi.generate, onSuccess: invalidate })
}

export function usePayrollAction() {
  const invalidate = useInvalidatePayroll()
  return useMutation({ mutationFn: ({ uuid, action }) => payrollApi.act(uuid, action), onSuccess: invalidate })
}

export function useVoidPayroll() {
  const invalidate = useInvalidatePayroll()
  return useMutation({ mutationFn: ({ uuid, reason }) => payrollApi.void(uuid, reason), onSuccess: invalidate })
}

export function usePayPayroll() {
  const invalidate = useInvalidatePayroll()
  return useMutation({ mutationFn: ({ uuid, values }) => payrollApi.pay(uuid, values), onSuccess: invalidate })
}

export function useReversePayment() {
  const invalidate = useInvalidatePayroll()
  return useMutation({ mutationFn: ({ paymentUuid, reason }) => payrollApi.reversePayment(paymentUuid, reason), onSuccess: invalidate })
}

export function useAdvances(params) {
  return useQuery({ queryKey: payrollKeys.advances(params), queryFn: () => payrollApi.listAdvances(params), placeholderData: keepPreviousData })
}

export function useIssueAdvance() {
  const invalidate = useInvalidatePayroll()
  return useMutation({ mutationFn: payrollApi.issueAdvance, onSuccess: invalidate })
}

export function useCancelAdvance() {
  const invalidate = useInvalidatePayroll()
  return useMutation({ mutationFn: ({ uuid, reason }) => payrollApi.cancelAdvance(uuid, reason), onSuccess: invalidate })
}

export function useAdjustments(params) {
  return useQuery({ queryKey: payrollKeys.adjustments(params), queryFn: () => payrollApi.listAdjustments(params), placeholderData: keepPreviousData })
}

export function useCreateAdjustment() {
  const invalidate = useInvalidatePayroll()
  return useMutation({ mutationFn: payrollApi.createAdjustment, onSuccess: invalidate })
}

export function useDeleteAdjustment() {
  const invalidate = useInvalidatePayroll()
  return useMutation({ mutationFn: payrollApi.deleteAdjustment, onSuccess: invalidate })
}

export function useSalaryProfile(staffUuid, enabled = true) {
  return useQuery({ queryKey: payrollKeys.profile(staffUuid), queryFn: () => payrollApi.salaryProfile(staffUuid), enabled: Boolean(staffUuid) && enabled })
}

export function useSaveSalaryProfile(staffUuid) {
  const queryClient = useQueryClient()
  const invalidate = useInvalidatePayroll()
  return useMutation({
    mutationFn: (values) => payrollApi.saveSalaryProfile(staffUuid, values),
    onSuccess: () => {
      invalidate()
      // staff.salary mirrors the base salary in force today.
      queryClient.invalidateQueries({ queryKey: staffKeys.all })
    },
  })
}
