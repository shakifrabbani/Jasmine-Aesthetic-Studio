import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { staffApi } from '@/services/api/staff'

export const staffKeys = {
  all: ['staff'],
  list: (params) => [...staffKeys.all, 'list', params],
  attendance: (uuid) => [...staffKeys.all, uuid, 'attendance'],
  leaves: (uuid) => [...staffKeys.all, uuid, 'leaves'],
  workingHours: (uuid) => [...staffKeys.all, uuid, 'working-hours'],
}

export function useStaffList(params) {
  return useQuery({
    queryKey: staffKeys.list(params),
    queryFn: () => staffApi.list(params),
    placeholderData: keepPreviousData,
  })
}

export function useStaffDetail(uuid, enabled = true) {
  return useQuery({
    queryKey: [...staffKeys.all, uuid, 'detail'],
    queryFn: () => staffApi.show(uuid),
    enabled: Boolean(uuid) && enabled,
  })
}

function useInvalidateStaff() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: staffKeys.all })
}

export function useCreateStaff() {
  const invalidate = useInvalidateStaff()
  return useMutation({ mutationFn: staffApi.create, onSuccess: invalidate })
}

export function useUpdateStaff() {
  const invalidate = useInvalidateStaff()
  return useMutation({
    mutationFn: ({ uuid, values }) => staffApi.update(uuid, values),
    onSuccess: invalidate,
  })
}

export function useDeleteStaff() {
  const invalidate = useInvalidateStaff()
  return useMutation({ mutationFn: staffApi.destroy, onSuccess: invalidate })
}

export function useStaffAttendance(uuid, enabled) {
  return useQuery({
    queryKey: staffKeys.attendance(uuid),
    queryFn: () => staffApi.listAttendance(uuid),
    enabled: Boolean(uuid) && enabled,
  })
}

export function useMarkAttendance(uuid) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (values) => staffApi.markAttendance(uuid, values),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: staffKeys.attendance(uuid) }),
  })
}

export function useStaffLeaves(uuid, enabled) {
  return useQuery({
    queryKey: staffKeys.leaves(uuid),
    queryFn: () => staffApi.listLeaves(uuid),
    enabled: Boolean(uuid) && enabled,
  })
}

export function useRequestLeave(uuid) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (values) => staffApi.requestLeave(uuid, values),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: staffKeys.leaves(uuid) }),
  })
}

export function useUpdateLeaveStatus(staffUuid) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ leaveUuid, status }) => staffApi.updateLeaveStatus(leaveUuid, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: staffKeys.leaves(staffUuid) })
      // Approving can flip the staff member's status to on_leave server-side.
      queryClient.invalidateQueries({ queryKey: staffKeys.all })
    },
  })
}

export function useCancelLeave(staffUuid) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (leaveUuid) => staffApi.cancelLeave(leaveUuid),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: staffKeys.leaves(staffUuid) })
      // Cancelling an active leave can flip the staff member back to active.
      queryClient.invalidateQueries({ queryKey: staffKeys.all })
    },
  })
}

export function useSyncStaffServices() {
  const invalidate = useInvalidateStaff()
  return useMutation({
    mutationFn: ({ uuid, serviceUuids }) => staffApi.syncServices(uuid, serviceUuids),
    onSuccess: invalidate,
  })
}

export function useStaffWorkingHours(uuid, enabled) {
  return useQuery({
    queryKey: staffKeys.workingHours(uuid),
    queryFn: () => staffApi.getWorkingHours(uuid),
    enabled: Boolean(uuid) && enabled,
  })
}

export function useUpdateStaffWorkingHours(uuid) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (hours) => staffApi.updateWorkingHours(uuid, hours),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: staffKeys.workingHours(uuid) }),
  })
}

// Same endpoint as useUpdateStaffWorkingHours, but the uuid travels with
// each mutate() call instead of being bound when the hook is first used —
// StaffFormDrawer needs this for a brand-new staff member, whose uuid
// doesn't exist yet at render time (only after the create call resolves).
export function useSaveStaffWorkingHours() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ uuid, hours }) => staffApi.updateWorkingHours(uuid, hours),
    onSuccess: (_data, { uuid }) => queryClient.invalidateQueries({ queryKey: staffKeys.workingHours(uuid) }),
  })
}
