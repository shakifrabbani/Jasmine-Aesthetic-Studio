import { useEffect, useMemo, useState } from 'react'
import { Plus, Pencil, Trash2, RotateCcw, Download, Paperclip } from 'lucide-react'
import { Button, Card, Table, Badge, Select, SearchBar, Pagination, SkeletonTable, EmptyState, Modal } from '@/components/ui'
import { ExpenseFormDrawer } from '@/components/expenses/ExpenseFormDrawer'
import { useExpensesList, useTrashedExpenses, useDeleteExpense, useRestoreExpense, useExportExpensesCsv } from '@/hooks/useExpenses'
import { useToast } from '@/hooks/useToast'
import { formatCurrencyPrecise, formatDate } from '@/utils/format'
import { useBranchFocus } from '@/hooks/useBranches'
import { BranchBadge } from '@/components/branches/BranchBadge'

const PER_PAGE = 10
const CATEGORY_VARIANT = { rent: 'default', utilities: 'info', salaries: 'warning', products: 'success', marketing: 'primary', maintenance: 'danger', other: 'default' }
const CATEGORY_FILTER_OPTIONS = [
  { value: '', label: 'All categories' },
  { value: 'rent', label: 'Rent' },
  { value: 'utilities', label: 'Utilities' },
  { value: 'salaries', label: 'Salaries' },
  { value: 'products', label: 'Products' },
  { value: 'marketing', label: 'Marketing' },
  { value: 'maintenance', label: 'Maintenance' },
  { value: 'other', label: 'Other' },
]

export function ExpensesListPage() {
  const [view, setView] = useState('active')
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [formTarget, setFormTarget] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)

  const toast = useToast()
  const { showBranchColumn, selectedBranch } = useBranchFocus()

  useEffect(() => {
    const id = setTimeout(() => setSearch(searchInput), 400)
    return () => clearTimeout(id)
  }, [searchInput])

  useEffect(() => setPage(1), [search, categoryFilter, dateFrom, dateTo, view])

  const params = useMemo(
    () => ({
      page,
      per_page: PER_PAGE,
      search: search || undefined,
      'filter[category]': categoryFilter || undefined,
      date_from: dateFrom || undefined,
      date_to: dateTo || undefined,
    }),
    [page, search, categoryFilter, dateFrom, dateTo],
  )

  const activeQuery = useExpensesList(params)
  const trashedQuery = useTrashedExpenses(params)
  const query = view === 'active' ? activeQuery : trashedQuery
  const isTrashed = view === 'trashed'

  const deleteExpense = useDeleteExpense()
  const restoreExpense = useRestoreExpense()
  const exportCsv = useExportExpensesCsv()

  const expenses = query.data?.data ?? []
  const meta = query.data?.meta

  const runDelete = () => {
    deleteExpense.mutate(confirmDelete.uuid, {
      onSuccess: () => {
        toast.success('Expense deleted', `"${confirmDelete.title}" moved to trash.`)
        setConfirmDelete(null)
      },
      onError: () => toast.error('Delete failed', 'Please try again.'),
    })
  }

  const handleRestore = (expense) => {
    restoreExpense.mutate(expense.uuid, {
      onSuccess: () => toast.success('Expense restored'),
      onError: () => toast.error('Restore failed'),
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Expenses</h1>
          <p className="mt-1 text-sm text-gray-500">{selectedBranch ? `${selectedBranch.name} expenses` : 'Expenses across every branch'}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" leadingIcon={Download} onClick={() => exportCsv.mutate(params)} isLoading={exportCsv.isPending}>
            Export CSV
          </Button>
          {!isTrashed && <Button leadingIcon={Plus} onClick={() => setFormTarget({ expense: null })}>New Expense</Button>}
        </div>
      </div>

      <div className="flex w-fit rounded-lg border border-gray-200 bg-white p-1 text-sm">
        <button type="button" onClick={() => setView('active')} className={`rounded-md px-3 py-1.5 font-medium transition-colors ${view === 'active' ? 'bg-primary text-white' : 'text-gray-600 hover:bg-gray-100'}`}>Active</button>
        <button type="button" onClick={() => setView('trashed')} className={`rounded-md px-3 py-1.5 font-medium transition-colors ${view === 'trashed' ? 'bg-primary text-white' : 'text-gray-600 hover:bg-gray-100'}`}>Trashed</button>
      </div>

      <Card>
        <Card.Body className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <SearchBar value={searchInput} onChange={setSearchInput} placeholder="Search expenses…" className="sm:max-w-xs" />
            <Select options={CATEGORY_FILTER_OPTIONS} value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="sm:max-w-[10rem]" />
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="h-10 rounded-lg border border-gray-300 px-3 text-sm" aria-label="From date" />
            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="h-10 rounded-lg border border-gray-300 px-3 text-sm" aria-label="To date" />
          </div>

          {query.isLoading ? (
            <SkeletonTable rows={PER_PAGE} columns={6} />
          ) : expenses.length === 0 ? (
            <EmptyState title={isTrashed ? 'Trash is empty' : 'No expenses found'} description={isTrashed ? undefined : 'Log your first expense to get started.'} />
          ) : (
            <Table>
              <Table.Head>
                <Table.Row>
                  <Table.HeaderCell>Title</Table.HeaderCell>
                  {showBranchColumn && <Table.HeaderCell>Branch</Table.HeaderCell>}
                  <Table.HeaderCell>Category</Table.HeaderCell>
                  <Table.HeaderCell>Amount</Table.HeaderCell>
                  <Table.HeaderCell>Date</Table.HeaderCell>
                  <Table.HeaderCell>Method</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Actions</Table.HeaderCell>
                </Table.Row>
              </Table.Head>
              <Table.Body>
                {expenses.map((expense) => (
                  <Table.Row key={expense.uuid}>
                    <Table.Cell>
                      <div className="flex items-center gap-1.5 font-medium text-gray-900">
                        {expense.title}
                        {expense.receipt_url && <Paperclip size={12} className="text-gray-400" aria-label="Has receipt" />}
                      </div>
                    </Table.Cell>
                    {showBranchColumn && <Table.Cell><BranchBadge branch={expense.branch} /></Table.Cell>}
                    <Table.Cell><Badge variant={CATEGORY_VARIANT[expense.category]}>{expense.category_label}</Badge></Table.Cell>
                    <Table.Cell>{formatCurrencyPrecise(expense.amount)}</Table.Cell>
                    <Table.Cell>{formatDate(expense.date)}</Table.Cell>
                    <Table.Cell>{expense.payment_method ?? '—'}</Table.Cell>
                    <Table.Cell>
                      <div className="flex justify-end gap-1">
                        {isTrashed ? (
                          <Button size="sm" variant="ghost" leadingIcon={RotateCcw} onClick={() => handleRestore(expense)} isLoading={restoreExpense.isPending}>
                            Restore
                          </Button>
                        ) : (
                          <>
                            <button type="button" onClick={() => setFormTarget({ expense })} className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700" aria-label={`Edit ${expense.title}`}>
                              <Pencil size={16} />
                            </button>
                            <button type="button" onClick={() => setConfirmDelete(expense)} className="rounded-md p-2 text-gray-500 hover:bg-red-50 hover:text-red-600" aria-label={`Delete ${expense.title}`}>
                              <Trash2 size={16} />
                            </button>
                          </>
                        )}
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

      <ExpenseFormDrawer isOpen={Boolean(formTarget)} onClose={() => setFormTarget(null)} expense={formTarget?.expense} />

      <Modal
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Delete expense?"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>Cancel</Button>
            <Button variant="danger" onClick={runDelete} isLoading={deleteExpense.isPending}>Delete</Button>
          </div>
        }
      >
        {`"${confirmDelete?.title}" will be moved to trash. You can restore it later.`}
      </Modal>
    </div>
  )
}
