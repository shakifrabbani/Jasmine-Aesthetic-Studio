// Include the account and role as well as the branch: an expired owner
// session must never lend its cached appointments to a branch admin.
export function selectAppointmentScope(state) {
  const user = state.auth.user
  const branch = user?.role === 'super_admin'
    ? state.branch.selectedBranchUuid ?? 'all'
    : user?.branch?.uuid ?? 'unassigned'
  return JSON.stringify([user?.uuid ?? 'guest', user?.role ?? 'guest', branch])
}

export function scopedAppointmentOptions(scope, options) {
  const [resource, ...key] = options.queryKey
  return {
    ...options,
    queryKey: [resource, scope, ...key],
    // Retain the previous page only within the same account and branch.
    placeholderData: options.placeholderData
      ? (data, previous) => previous?.queryKey[1] === scope
        ? options.placeholderData(data, previous)
        : undefined
      : undefined,
  }
}
