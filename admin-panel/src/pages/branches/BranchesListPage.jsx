import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Pencil, Trash2, Power, ShieldCheck, MapPin, Phone, Clock, LayoutDashboard } from 'lucide-react'
import { Button, Card, Table, Badge, Select, SearchBar, Pagination, SkeletonTable, EmptyState, Modal } from '@/components/ui'
import { BranchFormDrawer } from '@/components/branches/BranchFormDrawer'
import { BranchOverview } from '@/components/branches/BranchOverview'
import { useBranchesList, useSetBranchStatus, useDeleteBranch, useOpenBranch } from '@/hooks/useBranches'
import { useToast } from '@/hooks/useToast'
import { ROUTES } from '@/constants/routes'

const PER_PAGE = 10
const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
]

export function BranchesListPage() {
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [formTarget, setFormTarget] = useState(null)
  const [confirmStatus, setConfirmStatus] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)

  const toast = useToast()
  const openBranch = useOpenBranch()

  useEffect(() => {
    const id = setTimeout(() => setSearch(searchInput), 400)
    return () => clearTimeout(id)
  }, [searchInput])

  useEffect(() => setPage(1), [search, statusFilter])

  const params = useMemo(
    () => ({
      page,
      per_page: PER_PAGE,
      search: search || undefined,
      'filter[status]': statusFilter || undefined,
    }),
    [page, search, statusFilter],
  )

  const query = useBranchesList(params)
  const setStatus = useSetBranchStatus()
  const deleteBranch = useDeleteBranch()

  const branches = query.data?.data ?? []
  const meta = query.data?.meta

  const runStatusChange = () => {
    const { branch, status } = confirmStatus
    setStatus.mutate(
      { uuid: branch.uuid, status },
      {
        onSuccess: () => {
          toast.success(
            status === 'active' ? 'Branch activated' : 'Branch deactivated',
            status === 'active' ? `${branch.name} is taking bookings again.` : `${branch.name}'s admins have been signed out of the POS.`,
          )
          setConfirmStatus(null)
        },
        onError: (error) => toast.error('Update failed', error?.response?.data?.message ?? 'Please try again.'),
      },
    )
  }

  const runDelete = () => {
    deleteBranch.mutate(confirmDelete.uuid, {
      onSuccess: () => {
        toast.success('Branch deleted', `"${confirmDelete.name}" was removed.`)
        setConfirmDelete(null)
      },
      onError: (error) => {
        const errors = error?.response?.data?.errors
        toast.error('Cannot delete branch', errors?.branch?.[0] ?? error?.response?.data?.message ?? 'Please try again.')
        setConfirmDelete(null)
      },
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Branches</h1>
          <p className="mt-1 text-sm text-gray-500">
            Every location of Jasmine Aesthetic Studio. Each branch has its own staff, appointments, POS sales and expenses.
          </p>
        </div>
        <Button leadingIcon={Plus} onClick={() => setFormTarget({ branch: null })}>New Branch</Button>
      </div>

      <BranchOverview />

      <Card>
        <Card.Body className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <SearchBar value={searchInput} onChange={setSearchInput} placeholder="Search branches…" className="sm:max-w-xs" />
            <Select options={STATUS_FILTER_OPTIONS} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="sm:max-w-[10rem]" />
          </div>

          {query.isLoading ? (
            <SkeletonTable rows={4} columns={6} />
          ) : branches.length === 0 ? (
            <EmptyState
              title="No branches found"
              description="Create a branch, then add its Branch Admin — they set up the branch's POS logins."
              action={<Button leadingIcon={Plus} onClick={() => setFormTarget({ branch: null })}>New Branch</Button>}
            />
          ) : (
            <Table>
              <Table.Head>
                <Table.Row>
                  <Table.HeaderCell>Branch</Table.HeaderCell>
                  <Table.HeaderCell>Contact</Table.HeaderCell>
                  <Table.HeaderCell>Hours</Table.HeaderCell>
                  <Table.HeaderCell>Team</Table.HeaderCell>
                  <Table.HeaderCell>Status</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Actions</Table.HeaderCell>
                </Table.Row>
              </Table.Head>
              <Table.Body>
                {branches.map((branch) => {
                  const isActive = branch.status === 'active'

                  return (
                    <Table.Row key={branch.uuid}>
                      <Table.Cell>
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 min-w-[3rem] items-center justify-center rounded-lg bg-primary-tint px-2 font-mono text-xs font-bold text-primary-text">
                            {branch.code}
                          </span>
                          <div className="min-w-0">
                            {/* Click a branch to see all of its data across the panel. */}
                            <button type="button" onClick={() => openBranch(branch.uuid)} className="font-medium text-gray-900 hover:text-primary-text hover:underline">
                              {branch.name}
                            </button>
                            {branch.city && <p className="text-xs text-gray-500">{branch.city}</p>}
                          </div>
                        </div>
                      </Table.Cell>
                      <Table.Cell>
                        <div className="space-y-0.5 text-xs text-gray-600">
                          {branch.phone && <p className="flex items-center gap-1.5"><Phone size={12} className="text-gray-400" />{branch.phone}</p>}
                          {branch.address && <p className="flex max-w-[16rem] items-center gap-1.5 truncate"><MapPin size={12} className="shrink-0 text-gray-400" />{branch.address}</p>}
                          {!branch.phone && !branch.address && <span className="text-gray-400">Not set</span>}
                        </div>
                      </Table.Cell>
                      <Table.Cell>
                        <span className="flex items-center gap-1.5 text-xs text-gray-600">
                          <Clock size={12} className="text-gray-400" />
                          {branch.uses_default_hours ? 'Salon-wide hours' : 'Custom hours'}
                        </span>
                      </Table.Cell>
                      <Table.Cell>
                        <div className="text-xs text-gray-600">
                          <p>{branch.staff_count ?? 0} staff</p>
                          <Link to={`${ROUTES.BRANCH_ADMINS}?branch=${branch.uuid}`} className="text-primary-text hover:underline">
                            {branch.active_admins_count ?? 0} admin{(branch.active_admins_count ?? 0) === 1 ? '' : 's'}
                          </Link>
                          {(branch.active_admins_count ?? 0) === 0 && isActive && <Badge variant="warning" className="ml-1.5">No admin</Badge>}
                        </div>
                      </Table.Cell>
                      <Table.Cell>
                        <Badge variant={isActive ? 'success' : 'default'}>{branch.status_label}</Badge>
                      </Table.Cell>
                      <Table.Cell>
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openBranch(branch.uuid)}
                            className="rounded-md p-2 text-gray-500 hover:bg-primary-tint hover:text-primary-text"
                            aria-label={`View ${branch.name}'s data`}
                            title="View branch data"
                          >
                            <LayoutDashboard size={16} />
                          </button>
                          <Link
                            to={`${ROUTES.BRANCH_ADMINS}?branch=${branch.uuid}`}
                            className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                            aria-label={`Admins of ${branch.name}`}
                            title="Branch admins"
                          >
                            <ShieldCheck size={16} />
                          </Link>
                          <button type="button" onClick={() => setFormTarget({ branch })} className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700" aria-label={`Edit ${branch.name}`} title="Edit">
                            <Pencil size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmStatus({ branch, status: isActive ? 'inactive' : 'active' })}
                            className={`rounded-md p-2 ${isActive ? 'text-gray-500 hover:bg-amber-50 hover:text-amber-600' : 'text-green-600 hover:bg-green-50'}`}
                            aria-label={isActive ? `Deactivate ${branch.name}` : `Activate ${branch.name}`}
                            title={isActive ? 'Deactivate' : 'Activate'}
                          >
                            <Power size={16} />
                          </button>
                          <button type="button" onClick={() => setConfirmDelete(branch)} className="rounded-md p-2 text-gray-500 hover:bg-red-50 hover:text-red-600" aria-label={`Delete ${branch.name}`} title="Delete">
                            <Trash2 size={16} />
                          </button>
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

      <BranchFormDrawer isOpen={Boolean(formTarget)} onClose={() => setFormTarget(null)} branch={formTarget?.branch} />

      <Modal
        isOpen={Boolean(confirmStatus)}
        onClose={() => setConfirmStatus(null)}
        title={confirmStatus?.status === 'inactive' ? 'Deactivate branch?' : 'Activate branch?'}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmStatus(null)}>Cancel</Button>
            <Button variant={confirmStatus?.status === 'inactive' ? 'danger' : 'primary'} onClick={runStatusChange} isLoading={setStatus.isPending}>
              {confirmStatus?.status === 'inactive' ? 'Deactivate' : 'Activate'}
            </Button>
          </div>
        }
      >
        {confirmStatus?.status === 'inactive' ? (
          <div className="space-y-2 text-sm text-gray-600">
            <p><strong>{confirmStatus?.branch.name}</strong> will disappear from the website&apos;s booking form, and its Branch Admins and POS tills will be signed out immediately.</p>
            <p>All of its history (sales, appointments, staff, expenses) is kept and comes back if you reactivate it.</p>
          </div>
        ) : (
          <p className="text-sm text-gray-600"><strong>{confirmStatus?.branch.name}</strong> will take bookings again, and its Branch Admins and POS tills can sign in again.</p>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Delete branch?"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>Cancel</Button>
            <Button variant="danger" onClick={runDelete} isLoading={deleteBranch.isPending}>Delete</Button>
          </div>
        }
      >
        <p className="text-sm text-gray-600">
          Only a branch with no history can be deleted. If <strong>{confirmDelete?.name}</strong> already has staff, appointments, sales or expenses, deactivate it instead.
        </p>
      </Modal>
    </div>
  )
}
