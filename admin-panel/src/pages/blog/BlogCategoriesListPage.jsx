import { useEffect, useMemo, useState } from 'react'
import { Plus, Pencil, Trash2, RotateCcw, ImageOff } from 'lucide-react'
import { Button, Card, Table, Badge, SearchBar, Pagination, SkeletonTable, EmptyState, Modal } from '@/components/ui'
import { BlogCategoryFormDrawer } from '@/components/blog/BlogCategoryFormDrawer'
import {
  useBlogCategoriesList,
  useTrashedBlogCategories,
  useDeleteBlogCategory,
  useRestoreBlogCategory,
} from '@/hooks/useBlogCategories'
import { useToast } from '@/hooks/useToast'

const PER_PAGE = 10
const STATUS_VARIANT = { draft: 'default', published: 'success', archived: 'warning' }

export function BlogCategoriesListPage() {
  const [view, setView] = useState('active')
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [formTarget, setFormTarget] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)

  const toast = useToast()

  useEffect(() => {
    const id = setTimeout(() => setSearch(searchInput), 400)
    return () => clearTimeout(id)
  }, [searchInput])

  useEffect(() => setPage(1), [search, view])

  const params = useMemo(() => ({ page, per_page: PER_PAGE, search: search || undefined }), [page, search])

  const activeQuery = useBlogCategoriesList(params)
  const trashedQuery = useTrashedBlogCategories(params)
  const query = view === 'active' ? activeQuery : trashedQuery
  const isTrashed = view === 'trashed'

  const deleteCategory = useDeleteBlogCategory()
  const restoreCategory = useRestoreBlogCategory()

  const categories = query.data?.data ?? []
  const meta = query.data?.meta

  const runDelete = () => {
    deleteCategory.mutate(confirmDelete.uuid, {
      onSuccess: () => {
        toast.success('Category deleted', `"${confirmDelete.name}" moved to trash.`)
        setConfirmDelete(null)
      },
      onError: () => toast.error('Delete failed', 'Please try again.'),
    })
  }

  const handleRestore = (category) => {
    restoreCategory.mutate(category.uuid, {
      onSuccess: () => toast.success('Category restored', `"${category.name}" is active again.`),
      onError: () => toast.error('Restore failed', 'Please try again.'),
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Blog Categories</h1>
          <p className="mt-1 text-sm text-gray-500">Organize your blog posts into categories</p>
        </div>
        {!isTrashed && (
          <Button leadingIcon={Plus} onClick={() => setFormTarget({ category: null })}>
            New Category
          </Button>
        )}
      </div>

      <div className="flex w-fit rounded-lg border border-gray-200 bg-white p-1 text-sm">
        <button
          type="button"
          onClick={() => setView('active')}
          className={`rounded-md px-3 py-1.5 font-medium transition-colors ${view === 'active' ? 'bg-primary text-white' : 'text-gray-600 hover:bg-gray-100'}`}
        >
          Active
        </button>
        <button
          type="button"
          onClick={() => setView('trashed')}
          className={`rounded-md px-3 py-1.5 font-medium transition-colors ${view === 'trashed' ? 'bg-primary text-white' : 'text-gray-600 hover:bg-gray-100'}`}
        >
          Trashed
        </button>
      </div>

      <Card>
        <Card.Body className="space-y-4">
          <SearchBar value={searchInput} onChange={setSearchInput} placeholder="Search categories…" className="sm:max-w-xs" />

          {query.isLoading ? (
            <SkeletonTable rows={PER_PAGE} columns={3} />
          ) : categories.length === 0 ? (
            <EmptyState
              title={isTrashed ? 'Trash is empty' : 'No categories found'}
              description={isTrashed ? undefined : 'Try a different search, or add a new category.'}
            />
          ) : (
            <Table>
              <Table.Head>
                <Table.Row>
                  <Table.HeaderCell>Category</Table.HeaderCell>
                  <Table.HeaderCell>Status</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Actions</Table.HeaderCell>
                </Table.Row>
              </Table.Head>
              <Table.Body>
                {categories.map((category) => (
                  <Table.Row key={category.uuid}>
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
                          <div className="font-medium text-gray-900">{category.name}</div>
                          <div className="truncate text-xs text-gray-400">/{category.slug}</div>
                        </div>
                      </div>
                    </Table.Cell>
                    <Table.Cell>
                      <Badge variant={STATUS_VARIANT[category.status]}>{category.status}</Badge>
                    </Table.Cell>
                    <Table.Cell>
                      <div className="flex justify-end gap-1">
                        {isTrashed ? (
                          <Button size="sm" variant="ghost" leadingIcon={RotateCcw} onClick={() => handleRestore(category)} isLoading={restoreCategory.isPending}>
                            Restore
                          </Button>
                        ) : (
                          <>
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
                          </>
                        )}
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

      <BlogCategoryFormDrawer isOpen={Boolean(formTarget)} onClose={() => setFormTarget(null)} category={formTarget?.category} />

      <Modal
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Delete category?"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={runDelete} isLoading={deleteCategory.isPending}>
              Delete
            </Button>
          </div>
        }
      >
        {`"${confirmDelete?.name}" will be moved to trash. You can restore it later.`}
      </Modal>
    </div>
  )
}
