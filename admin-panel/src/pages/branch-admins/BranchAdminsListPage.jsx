import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus, Pencil, Trash2, KeyRound, Power, Store, ShieldCheck } from 'lucide-react'
import { Button, Card, Table, Badge, Select, SearchBar, Pagination, SkeletonTable, EmptyState, Modal, Alert } from '@/components/ui'
import { UserFormDrawer } from '@/components/users/UserFormDrawer'
import { ResetPasswordModal } from '@/components/users/ResetPasswordModal'
import { BranchBadge } from '@/components/branches/BranchBadge'
import { useUsersList, useUpdateUser, useDeleteUser } from '@/hooks/useUsers'
import { useBranchFocus } from '@/hooks/useBranches'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import { formatRelative } from '@/utils/format'

const PER_PAGE = 15
// POS logins have their own page (POS Logins) — this one is admin accounts.
const ADMIN_ROLES = 'super_admin,branch_admin'
const ROLE_FILTER_OPTIONS = [
  { value: '', label: 'All admins' },
  { value: 'branch_admin', label: 'Branch Admins' },
  { value: 'super_admin', label: 'Super Admins' },
]
const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'Any status' },
  { value: '1', label: 'Active' },
  { value: '0', label: 'Deactivated' },
]

/**
 * Admin accounts — Branch Admins (manage one branch in this panel and issue
 * its POS logins) and Super Admins (everything). Pre-filtered by
 * ?branch=<uuid> when opened from a branch row.
 */
export function BranchAdminsListPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const branchFilter = searchParams.get('branch') ?? ''
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [formTarget, setFormTarget] = useState(null)
  const [resetTarget, setResetTarget] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)

  const { user: me } = useAuth()
  const { branches } = useBranchFocus()
  const toast = useToast()

  useEffect(() => {
    const id = setTimeout(() => setSearch(searchInput), 400)
    return () => clearTimeout(id)
  }, [searchInput])

  useEffect(() => setPage(1), [search, roleFilter, statusFilter, branchFilter])

  const params = useMemo(
    () => ({
      page,
      per_page: PER_PAGE,
      search: search || undefined,
      'filter[role]': roleFilter || ADMIN_ROLES,
      'filter[is_active]': statusFilter || undefined,
      'filter[branch]': branchFilter || undefined,
    }),
    [page, search, roleFilter, statusFilter, branchFilter],
  )

  const query = useUsersList(params)
  const updateUser = useUpdateUser()
  const deleteUser = useDeleteUser()

  const users = query.data?.data ?? []
  const meta = query.data?.meta
  const branchOptions = [{ value: '', label: 'All branches' }, ...branches.map((b) => ({ value: b.uuid, label: b.name }))]
  const filteredBranch = branches.find((b) => b.uuid === branchFilter)

  const setBranchFilter = (uuid) => {
    const next = new URLSearchParams(searchParams)
    if (uuid) next.set('branch', uuid)
    else next.delete('branch')
    setSearchParams(next, { replace: true })
  }

  const toggleActive = (user) => {
    updateUser.mutate(
      {
        uuid: user.uuid,
        values: { name: user.name, email: user.email, phone: user.phone ?? '', role: user.role, branch_uuid: user.branch?.uuid ?? null, is_active: !user.is_active },
      },
      {
        onSuccess: () => toast.success(user.is_active ? 'Account deactivated' : 'Account reactivated', user.is_active ? `${user.name} has been signed out everywhere.` : `${user.name} can sign in again.`),
        onError: (error) => toast.error('Update failed', error?.response?.data?.errors?.user?.[0] ?? error?.response?.data?.message ?? 'Please try again.'),
      },
    )
  }

  const runDelete = () => {
    deleteUser.mutate(confirmDelete.uuid, {
      onSuccess: () => {
        toast.success('Account deleted', `${confirmDelete.name} can no longer sign in.`)
        setConfirmDelete(null)
      },
      onError: (error) => {
        toast.error('Delete failed', error?.response?.data?.errors?.user?.[0] ?? error?.response?.data?.message ?? 'Please try again.')
        setConfirmDelete(null)
      },
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Branch Admins</h1>
          <p className="mt-1 text-sm text-gray-500">
            Admin panel accounts. Branch Admins manage their own branch; Super Admins manage everything.
          </p>
        </div>
        <Button leadingIcon={Plus} onClick={() => setFormTarget({ user: null })}>New Account</Button>
      </div>

      <Alert variant="info" title="How branch access works">
        A Branch Admin signs in to <strong>this admin panel</strong> and only ever sees their own branch — its staff, appointments, sales,
        expenses and reports. They create their branch&apos;s <strong>POS logins</strong> for the desktop till and download the app from there.
        Deactivating an account or its branch signs it out immediately.
      </Alert>

      <Card>
        <Card.Body className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <SearchBar value={searchInput} onChange={setSearchInput} placeholder="Search name, email or phone…" className="sm:max-w-xs" />
            <Select options={branchOptions} value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)} className="sm:max-w-[12rem]" />
            <Select options={ROLE_FILTER_OPTIONS} value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="sm:max-w-[11rem]" />
            <Select options={STATUS_FILTER_OPTIONS} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="sm:max-w-[10rem]" />
          </div>

          {query.isLoading ? (
            <SkeletonTable rows={6} columns={6} />
          ) : users.length === 0 ? (
            <EmptyState
              title={filteredBranch ? `No accounts for ${filteredBranch.name} yet` : 'No accounts found'}
              description="Create a Branch Admin to manage this branch."
              action={<Button leadingIcon={Plus} onClick={() => setFormTarget({ user: null })}>New Account</Button>}
            />
          ) : (
            <Table>
              <Table.Head>
                <Table.Row>
                  <Table.HeaderCell>Account</Table.HeaderCell>
                  <Table.HeaderCell>Role</Table.HeaderCell>
                  <Table.HeaderCell>Branch</Table.HeaderCell>
                  <Table.HeaderCell>Status</Table.HeaderCell>
                  <Table.HeaderCell>Last sign-in</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Actions</Table.HeaderCell>
                </Table.Row>
              </Table.Head>
              <Table.Body>
                {users.map((user) => {
                  const isSelf = me?.uuid === user.uuid
                  const isBranchAdmin = user.role === 'branch_admin'

                  return (
                    <Table.Row key={user.uuid}>
                      <Table.Cell>
                        <p className="font-medium text-gray-900">
                          {user.name} {isSelf && <span className="ml-1 text-xs font-normal text-gray-400">(you)</span>}
                        </p>
                        <p className="text-xs text-gray-500">{user.email}{user.phone ? ` · ${user.phone}` : ''}</p>
                      </Table.Cell>
                      <Table.Cell>
                        <Badge variant={isBranchAdmin ? 'primary' : 'info'}>
                          {isBranchAdmin ? <Store size={12} /> : <ShieldCheck size={12} />}
                          {user.role_label}
                        </Badge>
                      </Table.Cell>
                      <Table.Cell>{isBranchAdmin ? <BranchBadge branch={user.branch} /> : <span className="text-xs text-gray-400">All branches</span>}</Table.Cell>
                      <Table.Cell>
                        <Badge variant={user.is_active ? 'success' : 'default'}>{user.is_active ? 'Active' : 'Deactivated'}</Badge>
                        {isBranchAdmin && user.branch?.status === 'inactive' && <Badge variant="warning" className="ml-1">Branch inactive</Badge>}
                      </Table.Cell>
                      <Table.Cell className="text-xs text-gray-500">{user.last_login_at ? formatRelative(user.last_login_at) : 'Never'}</Table.Cell>
                      <Table.Cell>
                        <div className="flex justify-end gap-1">
                          <button type="button" onClick={() => setFormTarget({ user })} className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700" aria-label={`Edit ${user.name}`} title="Edit">
                            <Pencil size={16} />
                          </button>
                          <button type="button" onClick={() => setResetTarget(user)} className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700" aria-label={`Reset password for ${user.name}`} title="Reset password">
                            <KeyRound size={16} />
                          </button>
                          {!isSelf && (
                            <>
                              <button
                                type="button"
                                onClick={() => toggleActive(user)}
                                className={`rounded-md p-2 ${user.is_active ? 'text-gray-500 hover:bg-amber-50 hover:text-amber-600' : 'text-green-600 hover:bg-green-50'}`}
                                aria-label={user.is_active ? `Deactivate ${user.name}` : `Reactivate ${user.name}`}
                                title={user.is_active ? 'Deactivate' : 'Reactivate'}
                              >
                                <Power size={16} />
                              </button>
                              <button type="button" onClick={() => setConfirmDelete(user)} className="rounded-md p-2 text-gray-500 hover:bg-red-50 hover:text-red-600" aria-label={`Delete ${user.name}`} title="Delete">
                                <Trash2 size={16} />
                              </button>
                            </>
                          )}
                        </div>
                      </Table.Cell>
                    </Table.Row>
                  )
                })}
              </Table.Body>
            </Table>
          )}

          {meta && meta.last_page > 1 && <Pagination currentPage={meta.current_page} totalPages={meta.last_page} onPageChange={setPage} />}
        </Card.Body>
      </Card>

      <UserFormDrawer isOpen={Boolean(formTarget)} onClose={() => setFormTarget(null)} user={formTarget?.user} defaultBranchUuid={branchFilter || undefined} />
      <ResetPasswordModal user={resetTarget} onClose={() => setResetTarget(null)} />

      <Modal
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Delete account?"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>Cancel</Button>
            <Button variant="danger" onClick={runDelete} isLoading={deleteUser.isPending}>Delete</Button>
          </div>
        }
      >
        <p className="text-sm text-gray-600">
          <strong>{confirmDelete?.name}</strong> will be signed out everywhere and can no longer sign in. Their past sales and activity stay on record.
          To lock them out only temporarily, deactivate the account instead.
        </p>
      </Modal>
    </div>
  )
}
