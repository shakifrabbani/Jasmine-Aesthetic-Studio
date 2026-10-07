import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { appointmentsApi } from '@/services/api/appointments'
import { customerKeys } from '@/hooks/useCustomers'

export const appointmentKeys = {
  all: ['appointments'],
  list: (params) => [...appointmentKeys.all, 'list', params],
  calendar: (year, month) => [...appointmentKeys.all, 'calendar', year, month],
  forCustomer: (uuid) => [...appointmentKeys.all, 'customer', uuid],
}

export function useAppointmentsList(params) {
  return useQuery({
    queryKey: appointmentKeys.list(params),
    queryFn: () => appointmentsApi.list(params),
    placeholderData: keepPreviousData,
  })
}

export function useAppointmentsCalendar(year, month) {
  return useQuery({
    queryKey: appointmentKeys.calendar(year, month),
    queryFn: () => appointmentsApi.calendar({ year, month }),
  })
}

export function useCustomerAppointments(uuid, enabled) {
  return useQuery({
    queryKey: appointmentKeys.forCustomer(uuid),
    queryFn: () => appointmentsApi.forCustomer(uuid),
    enabled: Boolean(uuid) && enabled,
  })
}

function useInvalidateAppointments() {
  const queryClient = useQueryClient()
  // A completed appointment can award reward points, so customers may also
  // need a refetch — cheap enough to always invalidate both together rather
  // than trying to know which mutation triggered which side effect.
  return () => {
    queryClient.invalidateQueries({ queryKey: appointmentKeys.all })
    queryClient.invalidateQueries({ queryKey: customerKeys.all })
  }
}

export function useBookAppointment() {
  const invalidate = useInvalidateAppointments()
  return useMutation({ mutationFn: appointmentsApi.book, onSuccess: invalidate })
}

export function useUpdateAppointment() {
  const invalidate = useInvalidateAppointments()
  return useMutation({
    mutationFn: ({ uuid, values }) => appointmentsApi.update(uuid, values),
    onSuccess: invalidate,
  })
}

export function useApproveAppointment() {
  const invalidate = useInvalidateAppointments()
  return useMutation({ mutationFn: appointmentsApi.approve, onSuccess: invalidate })
}

export function useRejectAppointment() {
  const invalidate = useInvalidateAppointments()
  return useMutation({
    mutationFn: ({ uuid, reason }) => appointmentsApi.reject(uuid, reason),
    onSuccess: invalidate,
  })
}

export function useCancelAppointment() {
  const invalidate = useInvalidateAppointments()
  return useMutation({
    mutationFn: ({ uuid, reason }) => appointmentsApi.cancel(uuid, reason),
    onSuccess: invalidate,
  })
}

export function useCompleteAppointment() {
  const invalidate = useInvalidateAppointments()
  return useMutation({ mutationFn: appointmentsApi.complete, onSuccess: invalidate })
}

export function useAssignStaff() {
  const invalidate = useInvalidateAppointments()
  return useMutation({
    mutationFn: ({ uuid, staffUuid }) => appointmentsApi.assignStaff(uuid, staffUuid),
    onSuccess: invalidate,
  })
}

export function useRecordPayment() {
  const invalidate = useInvalidateAppointments()
  return useMutation({
    mutationFn: ({ uuid, values }) => appointmentsApi.recordPayment(uuid, values),
    onSuccess: invalidate,
  })
}

export function useSendReminder() {
  const invalidate = useInvalidateAppointments()
  return useMutation({ mutationFn: appointmentsApi.sendReminder, onSuccess: invalidate })
}

export function useMarkNoShow() {
  const invalidate = useInvalidateAppointments()
  return useMutation({ mutationFn: appointmentsApi.markNoShow, onSuccess: invalidate })
}

export function useRescheduleAppointment() {
  const invalidate = useInvalidateAppointments()
  return useMutation({
    mutationFn: ({ uuid, scheduledAt }) => appointmentsApi.reschedule(uuid, scheduledAt),
    onSuccess: invalidate,
  })
}

export function useDeleteAppointment() {
  const invalidate = useInvalidateAppointments()
  return useMutation({ mutationFn: appointmentsApi.destroy, onSuccess: invalidate })
}

export function useAvailableSlots(params, enabled) {
  return useQuery({
    queryKey: [...appointmentKeys.all, 'available-slots', params],
    queryFn: () => appointmentsApi.availableSlots(params),
    enabled: Boolean(params.staffUuid && params.serviceUuid && params.date) && enabled,
  })
}
