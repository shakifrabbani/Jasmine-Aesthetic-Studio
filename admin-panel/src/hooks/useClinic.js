import { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { clinicApi } from '@/services/api/clinic'

const KEY = 'clinic'

// The last answer this browser had, per account: the clinic opens at once on it
// while the server's own answer is fetched behind. The API enforces every
// permission itself; this only decides what the screen offers.
const accessKey = (userId) => `jasmine-clinic-access:${userId}`

function savedAccess(userId) {
  try {
    return JSON.parse(localStorage.getItem(accessKey(userId))) ?? undefined
  } catch {
    return undefined
  }
}

function saveAccess(userId, data) {
  try {
    localStorage.setItem(accessKey(userId), JSON.stringify(data))
  } catch {
    // Storage full or blocked: the next visit simply waits for the server.
  }
}

async function fetchAccess(userId) {
  const data = await clinicApi.me()
  saveAccess(userId, data)
  return data
}

/** What this account may do in the clinic: { can(module, 'view' | 'manage'), isAdmin, clinic }. */
export function useClinicAccess() {
  const user = useSelector((state) => state.auth.user)
  const userId = user?.id ?? user?.uuid ?? 'me'
  // The owner may do everything, so needs no answer from the server to open the clinic.
  const isOwner = user?.role === 'super_admin'
  const query = useQuery({
    queryKey: [KEY, 'me', userId],
    queryFn: () => fetchAccess(userId),
    staleTime: 5 * 60 * 1000,
    initialData: () => savedAccess(userId),
    // Shown at once, then checked with the server.
    initialDataUpdatedAt: 0,
  })
  const permissions = query.data?.permissions ?? {}

  return {
    ...query,
    isLoading: query.isLoading && !isOwner,
    clinic: query.data?.clinic,
    role: query.data?.role,
    isAdmin: isOwner || Boolean(query.data?.is_admin),
    can: (module, ability = 'view') =>
      (isOwner && !query.data) || permissions[module] === 'manage' || (ability === 'view' && permissions[module] === 'view'),
  }
}

export const useClinicDashboard = (range) =>
  useQuery({ queryKey: [KEY, 'dashboard', range], queryFn: () => clinicApi.dashboard(range), placeholderData: keepPreviousData })

export const useClinicReport = (params) =>
  useQuery({ queryKey: [KEY, 'reports', params], queryFn: () => clinicApi.report(params), placeholderData: keepPreviousData })

export const useClinicList = (resource, params = {}, enabled = true) =>
  useQuery({ queryKey: [KEY, resource, 'list', params], queryFn: () => clinicApi.list(resource, params), placeholderData: keepPreviousData, enabled })

export const useClinicRecord = (resource, uuid) =>
  useQuery({ queryKey: [KEY, resource, uuid], queryFn: () => clinicApi.show(resource, uuid), enabled: Boolean(uuid) })

export const useClinicLookup = (resource, params = {}, enabled = true) =>
  useQuery({ queryKey: [KEY, resource, 'lookup', params], queryFn: () => clinicApi.lookup(resource, params), enabled, placeholderData: keepPreviousData })

export const useClinicQuery = (name, queryFn, options = {}) => useQuery({ queryKey: [KEY, name, options.params ?? null], queryFn, ...options })

/** Any change refreshes every clinic screen: one sale touches stock, packages, the dashboard and the log. */
export function useClinicMutation(mutationFn) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ predicate: (q) => q.queryKey[0] === KEY && q.queryKey[1] !== 'photo' }),
  })
}

/** A private photo, fetched with the session and shown from memory. */
export function useClinicPhoto(uuid) {
  const { data: blob, isError } = useQuery({
    queryKey: [KEY, 'photo', uuid],
    queryFn: () => clinicApi.photo(uuid),
    staleTime: Infinity,
    gcTime: 60 * 1000,
    enabled: Boolean(uuid),
  })
  const [url, setUrl] = useState(null)
  useEffect(() => {
    if (!blob) return undefined
    const objectUrl = URL.createObjectURL(blob)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [blob])

  return { url, isError }
}

export function useDebounced(value, ms = 350) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), ms)
    return () => clearTimeout(id)
  }, [value, ms])
  return debounced
}
