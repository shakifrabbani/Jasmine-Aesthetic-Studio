import { useEffect, useMemo, useState } from 'react'
import { Download, KeyRound, Pencil, Plus, Power, Trash2 } from 'lucide-react'
import { Button, Card, Table, Badge, Select, SearchBar, Pagination, SkeletonTable, EmptyState, Modal } from '@/components/ui'
import { BrandLogo } from '@/components/brand/BrandMark'
import { UserFormDrawer } from '@/components/users/UserFormDrawer'
import { ResetPasswordModal } from '@/components/users/ResetPasswordModal'
import { BranchBadge } from '@/components/branches/BranchBadge'
import { useUsersList, useUpdateUser, useDeleteUser } from '@/hooks/useUsers'
import { useBranchFocus } from '@/hooks/useBranches'
import { usePosApp } from '@/hooks/useMyBranch'
import { useRole } from '@/hooks/useRole'
import { useToast } from '@/hooks/useToast'
import { formatRelative } from '@/utils/format'

const PER_PAGE = 15

/**
 * Download the POS desktop app, then give each till a POS login. A till
 * signs in once with its login and stays signed in; switching the login off,
 * resetting its password or deleting it signs that till out straight away.
 */
function PosAppCard({ isSuperAdmin }) {
  const { data: app, isLoading } = usePosApp()

  return (
    <Card>
      <Card.Body className="flex flex-col gap-5 lg:flex-row lg:items-center">
        <div className="flex items-start gap-4 lg:flex-1">
          {/* The app's own icon — the same logo badge the installer and taskbar show. */}
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-primary/15 bg-white shadow-sm">
            <BrandLogo className="h-12 w-12" />
          </span>
          <div className="min-w-0">
            <p className="text-base font-semibold text-gray-900">Jasmine Aesthetic Studio POS — desktop app</p>
            <p className="mt-0.5 text-sm text-gray-500">
              {app?.version ? `Version ${app.version} · ` : ''}
              {app?.platform ?? 'Windows'}
            </p>
            <ol className="mt-3 space-y-1 text-sm text-gray-600">
              <li>
                <span className="font-semibold text-gray-800">1.</span> Download and install it on {isSuperAdmin ? 'the branch' : 'your branch'}&apos;s counter computer.
              </li>
              <li>
                <span className="font-semibold text-gray-800">2.</span> Create a POS login below{isSuperAdmin ? ' for that branch' : ''}.
              </li>
              <li>
                <span className="font-semibold text-gray-800">3.</span> Sign in on the till <strong>once</strong> — it stays signed in until you switch the login off.
              </li>
            </ol>
          </div>
        </div>
        <div className="shrink-0">
          {app?.available ? (
            <a
              href={app.download_url}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-primary-hover"
            >
              <Download size={18} /> Download POS app
            </a>
          ) : (
            <p className="max-w-xs text-sm text-gray-500">{isLoading ? 'Checking for the latest version…' : 'The download link isn’t set up yet — ask the Super Admin.'}</p>
          )}
        </div>
      </Card.Body>
    </Card>
  )
}

export function PosLoginsPage() {
  const { isSuperAdmin, ownBranch } = useRole()
  const { branches, selectedBranchUuid } = useBranchFocus()
  const toast = useToast()
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  // A Super Admin with a branch open sees that branch's logins, like its Branch Admin does.
  const [branchFilter, setBranchFilter] = useState(isSuperAdmin ? (selectedBranchUuid ?? '') : '')
  const [prevFocus, setPrevFocus] = useState(selectedBranchUuid)
  if (selectedBranchUuid !== prevFocus) {
    setPrevFocus(selectedBranchUuid)
    setBranchFilter(isSuperAdmin ? (selectedBranchUuid ?? '') : '')
  }
  const [formTarget, setFormTarget] = useState(null)
  const [resetTarget, setResetTarget] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)

  useEffect(() => {
    const id = setTimeout(() => setSearch(searchInput), 400)
    return () => clearTimeout(id)
  }, [searchInput])

  useEffect(() => setPage(1), [search, branchFilter])

  const params = useMemo(
    () => ({
      page,
      per_page: PER_PAGE,
      search: search || undefined,
      'filter[role]': 'pos_user',
      'filter[branch]': branchFilter || undefined,
    }),
    [page, search, branchFilter],
  )

  const query = useUsersList(params)
  const updateUser = useUpdateUser()
  const deleteUser = useDeleteUser()

  const logins = query.data?.data ?? []
  const meta = query.data?.meta
  const branchOptions = [{ value: '', label: 'All branches' }, ...branches.map((b) => ({ value: b.uuid, label: b.name }))]

  const toggleActive = (login) => {
    updateUser.mutate(
      {
        uuid: login.uuid,
        values: { name: login.name, email: login.email, phone: login.phone ?? '', role: 'pos_user', branch_uuid: login.branch?.uuid ?? null, is_active: !login.is_active },
      },
      {
        onSuccess: () =>
          toast.success(login.is_active ? 'POS login switched off' : 'POS login switched on', login.is_active ? `Its till has been signed out.` : `It can sign a till in again.`),
        onError: (error) => toast.error('Update failed', error?.response?.data?.message ?? 'Please try again.'),
      },
    )
  }

  const runDelete = () => {
    deleteUser.mutate(confirmDelete.uuid, {
      onSuccess: () => {
        toast.success('POS login deleted', `${confirmDelete.name} can no longer be used on a till.`)
        setConfirmDelete(null)
      },
      onError: (error) => {
        toast.error('Delete failed', error?.response?.data?.message ?? 'Please try again.')
        setConfirmDelete(null)
      },
    })
  }

  const newLogin = () => setFormTarget({ user: null })

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">POS Logins</h1>
          <p className="mt-1 text-sm text-gray-500">
            {isSuperAdmin ? 'Sign-in logins for every branch’s desktop till.' : `Sign-in logins for ${ownBranch?.name ?? 'your branch'}’s desktop till.`}
          </p>
        </div>
        <Button leadingIcon={Plus} onClick={newLogin}>New POS Login</Button>
      </div>

      <PosAppCard isSuperAdmin={isSuperAdmin} />

      <Card>
        <Card.Body className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <SearchBar value={searchInput} onChange={setSearchInput} placeholder="Search name or email…" className="sm:max-w-xs" />
            {isSuperAdmin && <Select options={branchOptions} value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)} className="sm:max-w-[12rem]" />}
          </div>

          {query.isLoading ? (
            <SkeletonTable rows={4} columns={5} />
          ) : logins.length === 0 ? (
            <EmptyState
              title="No POS logins yet"
              description="Create one, then sign the branch's POS app in with it."
              action={<Button leadingIcon={Plus} onClick={newLogin}>New POS Login</Button>}
            />
          ) : (
            <Table>
              <Table.Head>
                <Table.Row>
                  <Table.HeaderCell>Login</Table.HeaderCell>
                  {isSuperAdmin && <Table.HeaderCell>Branch</Table.HeaderCell>}
                  <Table.HeaderCell>Status</Table.HeaderCell>
                  <Table.HeaderCell>Last signed in</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Actions</Table.HeaderCell>
                </Table.Row>
              </Table.Head>
              <Table.Body>
                {logins.map((login) => (
                  <Table.Row key={login.uuid}>
                    <Table.Cell>
                      <p className="font-medium text-gray-900">{login.name}</p>
                      <p className="text-xs text-gray-500">{login.email}</p>
                    </Table.Cell>
                    {isSuperAdmin && (
                      <Table.Cell>
                        <BranchBadge branch={login.branch} />
                      </Table.Cell>
                    )}
                    <Table.Cell>
                      <Badge variant={login.is_active ? 'success' : 'default'}>{login.is_active ? 'Active' : 'Switched off'}</Badge>
                    </Table.Cell>
                    <Table.Cell className="text-xs text-gray-500">{login.last_login_at ? formatRelative(login.last_login_at) : 'Not used yet'}</Table.Cell>
                    <Table.Cell>
                      <div className="flex justify-end gap-1">
                        <button type="button" onClick={() => setFormTarget({ user: login })} className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700" aria-label={`Edit ${login.name}`} title="Edit">
                          <Pencil size={16} />
                        </button>
                        <button type="button" onClick={() => setResetTarget(login)} className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700" aria-label={`Reset password for ${login.name}`} title="Reset password">
                          <KeyRound size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleActive(login)}
                          className={`rounded-md p-2 ${login.is_active ? 'text-gray-500 hover:bg-amber-50 hover:text-amber-600' : 'text-green-600 hover:bg-green-50'}`}
                          aria-label={login.is_active ? `Switch off ${login.name}` : `Switch on ${login.name}`}
                          title={login.is_active ? 'Switch off (signs the till out)' : 'Switch on'}
                        >
                          <Power size={16} />
                        </button>
                        <button type="button" onClick={() => setConfirmDelete(login)} className="rounded-md p-2 text-gray-500 hover:bg-red-50 hover:text-red-600" aria-label={`Delete ${login.name}`} title="Delete">
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          )}

          {meta && meta.last_page > 1 && <Pagination currentPage={meta.current_page} totalPages={meta.last_page} onPageChange={setPage} />}
        </Card.Body>
      </Card>

      <UserFormDrawer mode="pos" isOpen={Boolean(formTarget)} onClose={() => setFormTarget(null)} user={formTarget?.user} defaultBranchUuid={branchFilter || undefined} />
      <ResetPasswordModal user={resetTarget} onClose={() => setResetTarget(null)} />

      <Modal
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Delete POS login?"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>Cancel</Button>
            <Button variant="danger" onClick={runDelete} isLoading={deleteUser.isPending}>Delete</Button>
          </div>
        }
      >
        <p className="text-sm text-gray-600">
          <strong>{confirmDelete?.name}</strong> is signed out of its till and can&apos;t be used again. Sales made with it stay on record. To pause it
          instead, switch it off.
        </p>
      </Modal>
    </div>
  )
}
