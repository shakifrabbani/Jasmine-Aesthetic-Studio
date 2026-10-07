import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { usersApi } from '@/services/api/users'

export const userKeys = {
  all: ['users'],
  list: (params) => [...userKeys.all, 'list', params],
}

export function useUsersList(params) {
  return useQuery({
    queryKey: userKeys.list(params),
    queryFn: () => usersApi.list(params),
    placeholderData: keepPreviousData,
  })
}

function useInvalidateUsers() {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: userKeys.all })
    // Branch rows show their admin counts.
    queryClient.invalidateQueries({ queryKey: ['branches'] })
  }
}

export function useCreateUser() {
  const invalidate = useInvalidateUsers()
  return useMutation({ mutationFn: usersApi.create, onSuccess: invalidate })
}

export function useUpdateUser() {
  const invalidate = useInvalidateUsers()
  return useMutation({
    mutationFn: ({ uuid, values }) => usersApi.update(uuid, values),
    onSuccess: invalidate,
  })
}

export function useResetUserPassword() {
  return useMutation({ mutationFn: ({ uuid, values }) => usersApi.resetPassword(uuid, values) })
}

export function useDeleteUser() {
  const invalidate = useInvalidateUsers()
  return useMutation({ mutationFn: usersApi.destroy, onSuccess: invalidate })
}
