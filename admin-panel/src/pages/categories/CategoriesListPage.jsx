import { useEffect, useMemo, useState } from 'react'
import { Plus, Pencil, Trash2, ImageOff, Eye } from 'lucide-react'
import { Button, Card, Table, Badge, SearchBar, Pagination, SkeletonTable, EmptyState, Modal } from '@/components/ui'
import { CategoryFormDrawer } from '@/components/categories/CategoryFormDrawer'
import { useCategoriesList, useDeleteCategory, useBulkDeleteCategories, useBulkCategoryStatus } from '@/hooks/useCategories'
import { useToast } from '@/hooks/useToast'

const PER_PAGE = 10
const STATUS_VARIANT = { draft: 'default', published: 'success', archived: 'warning' }

// A category still holding services is refused by the API with the reason under `category`.
const deleteError = (error) => error?.response?.data?.errors?.category?.[0] ?? error?.response?.data?.message ?? 'Please try again.'

export function CategoriesListPage() {
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState([])
  const [formTarget, setFormTarget] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)

  const toast = useToast()

  useEffect(() => {
    const id = setTimeout(() => setSearch(searchInput), 400)
    return () => clearTimeout(id)
  }, [searchInput])

  useEffect(() => setPage(1), [search])
  useEffect(() => setSelected([]), [page])

  const params = useMemo(
    () => ({ page, per_page: PER_PAGE, search: search || undefined }),
    [page, search],
  )

  const query = useCategoriesList(params)
  const deleteCategory = useDeleteCategory()
  const bulkDelete = useBulkDeleteCategories()
  const bulkStatus = useBulkCategoryStatus()

  const categories = query.data?.data ?? []
  const meta = query.data?.meta

  const allSelected = categories.length > 0 && selected.length === categories.length
  const toggleAll = () => setSelected(allSelected ? [] : categories.map((c) => c.uuid))
  const toggleOne = (uuid) =>
    setSelected((prev) => (prev.includes(uuid) ? prev.filter((id) => id !== uuid) : [...prev, uuid]))

  const publishSelected = () => {
    bulkStatus.mutate(
      { uuids: selected, status: 'published' },
      {
        onSuccess: (data) => {
          toast.success('Published', `${data.updated} categorie(s) are now on the website and the till.`)
          setSelected([])
        },
        onError: () => toast.error('Could not publish', 'Please try again.'),
      },
    )
  }

  const runDelete = (target) => {
    if (target === 'bulk') {
      bulkDelete.mutate(selected, {
        onSuccess: (data) => {
          toast.success('Categories deleted', `${data.deleted} categorie(s) removed.`)
          setSelected([])
          setConfirmDelete(null)
        },
        onError: (error) => toast.error('Delete failed', deleteError(error)),
      })
    } else {
      deleteCategory.mutate(target.uuid, {
        onSuccess: () => {
          toast.success('Category deleted', `"${target.name}" has been removed.`)
          setConfirmDelete(null)
        },
        onError: (error) => toast.error('Delete failed', deleteError(error)),
      })
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Categories</h1>
          <p className="mt-1 text-sm text-gray-500">The menu's categories — the till's category tiles and the website follow this list, in this order. Only published ones are shown there.</p>
        </div>
        <Button leadingIcon={Plus} onClick={() => setFormTarget({ category: null })}>
          New Category
        </Button>
      </div>

      <Card>
        <Card.Body className="space-y-4">
          <SearchBar value={searchInput} onChange={setSearchInput} placeholder="Search categories…" className="sm:max-w-xs" />

          {selected.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 rounded-lg bg-primary-tint px-4 py-3">
              <span className="text-sm font-medium text-primary-hover">{selected.length} selected</span>
              <Button size="sm" leadingIcon={Eye} onClick={publishSelected} isLoading={bulkStatus.isPending}>
                Publish selected
              </Button>
              <Button size="sm" variant="danger" leadingIcon={Trash2} onClick={() => setConfirmDelete({ bulk: true })}>
                Delete selected
              </Button>
              <button type="button" onClick={() => setSelected([])} className="ml-auto text-xs text-gray-500 hover:underline">
                Clear selection
              </button>
            </div>
          )}

          {query.isLoading ? (
            <SkeletonTable rows={PER_PAGE} columns={6} />
          ) : categories.length === 0 ? (
            <EmptyState title="No categories found" description="Try a different search, or add a new category." />
          ) : (
            <Table>
              <Table.Head>
                <Table.Row>
                  <Table.HeaderCell className="w-10">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleAll}
                      className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-2 focus:ring-primary/30"
                      aria-label="Select all"
                    />
                  </Table.HeaderCell>
                  <Table.HeaderCell className="w-16">Position</Table.HeaderCell>
                  <Table.HeaderCell>Category</Table.HeaderCell>
                  <Table.HeaderCell>Services</Table.HeaderCell>
                  <Table.HeaderCell>Status</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Actions</Table.HeaderCell>
                </Table.Row>
              </Table.Head>
              <Table.Body>
                {categories.map((category) => (
                  <Table.Row key={category.uuid}>
                    <Table.Cell>
                      <input
                        type="checkbox"
                        checked={selected.includes(category.uuid)}
                        onChange={() => toggleOne(category.uuid)}
                        className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-2 focus:ring-primary/30"
                        aria-label={`Select ${category.name}`}
                      />
                    </Table.Cell>
                    <Table.Cell className="tabular-nums text-gray-500">{category.display_order}</Table.Cell>
                    <Table.Cell>
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gray-100">
                          {category.image_url ? (
                            <img src={category.image_url} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <ImageOff size={16} className="text-gray-300" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-medium text-gray-900">
                            {category.name}
                            {category.pos_price_editable && (
                              <Badge variant="warning" className="ml-2" title="The till may set this category's prices on a bill">
                                price set at till
                              </Badge>
                            )}
                          </div>
                          <div className="truncate text-xs text-gray-400">/{category.slug}</div>
                        </div>
                      </div>
                    </Table.Cell>
                    <Table.Cell className="tabular-nums text-gray-600">{category.services_count ?? '—'}</Table.Cell>
                    <Table.Cell>
                      <Badge variant={STATUS_VARIANT[category.status]}>{category.status}</Badge>
                    </Table.Cell>
                    <Table.Cell>
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setFormTarget({ category })}
                          className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                          aria-label={`Edit ${category.name}`}
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(category)}
                          className="rounded-md p-2 text-gray-500 hover:bg-red-50 hover:text-red-600"
                          aria-label={`Delete ${category.name}`}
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

      <CategoryFormDrawer isOpen={Boolean(formTarget)} onClose={() => setFormTarget(null)} category={formTarget?.category} />

      <Modal
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Delete category?"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => runDelete(confirmDelete?.bulk ? 'bulk' : confirmDelete)}
              isLoading={deleteCategory.isPending || bulkDelete.isPending}
            >
              Delete
            </Button>
          </div>
        }
      >
        {confirmDelete?.bulk
          ? `This will permanently delete ${selected.length} selected categorie(s).`
          : `"${confirmDelete?.name}" will be permanently deleted.`}
      </Modal>
    </div>
  )
}
