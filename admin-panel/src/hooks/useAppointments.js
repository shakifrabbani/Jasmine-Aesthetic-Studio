import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { useSelector } from 'react-redux'
import { selectAppointmentScope, scopedAppointmentOptions } from '@/services/branch/appointmentScope'
import { appointmentsApi } from '@/services/api/appointments'
import { invalidateMoneyQueries } from '@/utils/moneyQueries'

export const appointmentKeys = {
  all: ['appointments'],
  list: (params) => [...appointmentKeys.all, 'list', params],
  calendar: (year, month) => [...appointmentKeys.all, 'calendar', year, month],
  forCustomer: (uuid) => [...appointmentKeys.all, 'customer', uuid],
}

function useAppointmentQuery(options) {
  const scope = useSelector(selectAppointmentScope)
  const branch = JSON.parse(scope)[2]
  return useQuery(scopedAppointmentOptions(scope, {
    ...options,
    queryFn: ({ signal }) => options.queryFn({ signal, headers: { 'X-Branch': branch } }),
  }))
}

export function useAppointmentsList(params) {
  return useAppointmentQuery({
    queryKey: appointmentKeys.list(params),
    queryFn: (config) => appointmentsApi.list(params, config),
    placeholderData: keepPreviousData,
  })
}

export function useAppointmentsCalendar(year, month) {
  return useAppointmentQuery({
    queryKey: appointmentKeys.calendar(year, month),
    queryFn: (config) => appointmentsApi.calendar({ year, month }, config),
  })
}

export function useCustomerAppointments(uuid, enabled) {
  return useAppointmentQuery({
    queryKey: appointmentKeys.forCustomer(uuid),
    queryFn: (config) => appointmentsApi.forCustomer(uuid, config),
    enabled: Boolean(uuid) && enabled,
  })
}

function useInvalidateAppointments() {
  const queryClient = useQueryClient()
  // A completed appointment can award reward points and raises its bill;
  // marking one paid takes a payment on that bill. Cheap enough to always
  // invalidate everything a bill touches (appointments and customers
  // included) rather than trying to know which mutation triggered what.
  return () => invalidateMoneyQueries(queryClient)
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
  return useAppointmentQuery({
    queryKey: [...appointmentKeys.all, 'available-slots', params],
    queryFn: (config) => appointmentsApi.availableSlots(params, config),
    enabled: Boolean(params.staffUuid && params.serviceUuid && params.date) && enabled,
  })
}
