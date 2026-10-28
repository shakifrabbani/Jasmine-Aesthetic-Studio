import { useEffect, useMemo, useState } from 'react'
import { Plus, Pencil, Trash2, UserRound, CalendarClock } from 'lucide-react'
import { Button, Card, Table, Badge, Select, SearchBar, Pagination, SkeletonTable, EmptyState, Modal, Tabs } from '@/components/ui'
import { SalaryIncentivesTab } from '@/components/payroll/SalaryIncentivesTab'
import { StaffFormDrawer } from '@/components/staff/StaffFormDrawer'
import { StaffDetailDrawer } from '@/components/staff/StaffDetailDrawer'
import { useStaffList, useDeleteStaff } from '@/hooks/useStaff'
import { useBranchFocus } from '@/hooks/useBranches'
import { BranchBadge } from '@/components/branches/BranchBadge'
import { useToast } from '@/hooks/useToast'
import { formatCurrencyPrecise } from '@/utils/format'

const PER_PAGE = 10
const PAGE_TABS = [
  { value: 'team', label: 'Team' },
  { value: 'salary', label: 'Salary & Incentives' },
]
const STATUS_VARIANT = { active: 'success', inactive: 'default', on_leave: 'warning' }
const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'on_leave', label: 'On Leave' },
]

export function StaffListPage() {
  const [tab, setTab] = useState('team')
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [formTarget, setFormTarget] = useState(null)
  const [detailTarget, setDetailTarget] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)

  const toast = useToast()
  const { showBranchColumn, selectedBranch } = useBranchFocus()

  useEffect(() => {
    const id = setTimeout(() => setSearch(searchInput), 400)
    return () => clearTimeout(id)
  }, [searchInput])

  useEffect(() => setPage(1), [search, statusFilter])

  const params = useMemo(
    () => ({ page, per_page: PER_PAGE, search: search || undefined, 'filter[status]': statusFilter || undefined }),
    [page, search, statusFilter],
  )

  const query = useStaffList(params)
  const deleteStaff = useDeleteStaff()

  const staff = query.data?.data ?? []
  const meta = query.data?.meta

  const runDelete = () => {
    deleteStaff.mutate(confirmDelete.uuid, {
      onSuccess: () => {
        toast.success('Staff member removed', `"${confirmDelete.name}" has been removed.`)
        setConfirmDelete(null)
      },
      onError: () => toast.error('Delete failed', 'Please try again.'),
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Staff</h1>
          <p className="mt-1 text-sm text-gray-500">
            {selectedBranch ? `${selectedBranch.name} team — attendance, leave and schedules` : 'Your nail artists across every branch — attendance, leave and schedules'}
          </p>
        </div>
        {tab === 'team' && (
          <Button leadingIcon={Plus} onClick={() => setFormTarget({ staff: null })}>
            New Staff Member
          </Button>
        )}
      </div>

      <div className="overflow-x-auto">
        <Tabs tabs={PAGE_TABS} active={tab} onChange={setTab} />
      </div>

      {tab === 'salary' && <SalaryIncentivesTab />}

      {tab === 'team' && (
      <Card>
        <Card.Body className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <SearchBar value={searchInput} onChange={setSearchInput} placeholder="Search staff…" className="sm:max-w-xs" />
            <Select
              options={STATUS_FILTER_OPTIONS}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="sm:max-w-[10rem]"
            />
          </div>

          {query.isLoading ? (
            <SkeletonTable rows={PER_PAGE} columns={6} />
          ) : staff.length === 0 ? (
            <EmptyState title="No staff found" description="Try adjusting your search or filters, or add a new staff member." />
          ) : (
            <Table>
              <Table.Head>
                <Table.Row>
                  <Table.HeaderCell>Staff</Table.HeaderCell>
                  {showBranchColumn && <Table.HeaderCell>Branch</Table.HeaderCell>}
                  <Table.HeaderCell>Specialization</Table.HeaderCell>
                  <Table.HeaderCell>Experience</Table.HeaderCell>
                  <Table.HeaderCell>Salary</Table.HeaderCell>
                  <Table.HeaderCell>Status</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Actions</Table.HeaderCell>
                </Table.Row>
              </Table.Head>
              <Table.Body>
                {staff.map((member) => (
                  <Table.Row key={member.uuid}>
                    <Table.Cell>
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gray-100">
                          {member.photo_url ? (
                            <img src={member.photo_url} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <UserRound size={18} className="text-gray-300" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-medium text-gray-900">{member.name}</div>
                          <div className="truncate text-xs text-gray-400">{member.email ?? member.phone ?? '—'}</div>
                        </div>
                      </div>
                    </Table.Cell>
                    {showBranchColumn && (
                      <Table.Cell>
                        <BranchBadge branch={member.branch} />
                      </Table.Cell>
                    )}
                    <Table.Cell>{member.specialization ?? member.designation ?? '—'}</Table.Cell>
                    <Table.Cell>{member.experience_years !== null ? `${member.experience_years} yrs` : '—'}</Table.Cell>
                    <Table.Cell>{member.salary !== null ? formatCurrencyPrecise(member.salary) : '—'}</Table.Cell>
                    <Table.Cell>
                      <Badge variant={STATUS_VARIANT[member.status]}>{member.status.replace('_', ' ')}</Badge>
                    </Table.Cell>
                    <Table.Cell>
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setDetailTarget(member)}
                          className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                          aria-label={`Schedule, qualified services & attendance for ${member.name}`}
                          title="Working Hours, Qualified Services, Attendance & Leave"
                        >
                          <CalendarClock size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormTarget({ staff: member })}
                          className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                          aria-label={`Edit ${member.name}`}
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(member)}
                          className="rounded-md p-2 text-gray-500 hover:bg-red-50 hover:text-red-600"
                          aria-label={`Delete ${member.name}`}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          )}

          {meta && meta.last_page > 1 && (
            <Pagination currentPage={meta.current_page} totalPages={meta.last_page} onPageChange={setPage} />
          )}
        </Card.Body>
      </Card>
      )}

      <StaffFormDrawer isOpen={Boolean(formTarget)} onClose={() => setFormTarget(null)} staff={formTarget?.staff} />
      <StaffDetailDrawer isOpen={Boolean(detailTarget)} onClose={() => setDetailTarget(null)} staff={detailTarget} />

      <Modal
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Remove staff member?"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={runDelete} isLoading={deleteStaff.isPending}>
              Remove
            </Button>
          </div>
        }
      >
        {`"${confirmDelete?.name}" will be removed from the staff list.`}
      </Modal>
    </div>
  )
}
