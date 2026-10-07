import { useEffect, useMemo, useState } from 'react'
import { Plus, Pencil, Trash2, RotateCcw, Star, ArrowUp, ArrowDown, ImageOff, Clock } from 'lucide-react'
import { Button, Card, Table, Badge, Select, SearchBar, Pagination, SkeletonTable, EmptyState, Modal } from '@/components/ui'
import { BlogPostFormDrawer } from '@/components/blog/BlogPostFormDrawer'
import {
  useBlogPostsList,
  useTrashedBlogPosts,
  useDeleteBlogPost,
  useRestoreBlogPost,
  useReorderBlogPosts,
} from '@/hooks/useBlogPosts'
import { useBlogCategoriesList } from '@/hooks/useBlogCategories'
import { useToast } from '@/hooks/useToast'
import { formatDate } from '@/utils/format'

const PER_PAGE = 10

const STATUS_VARIANT = { draft: 'default', published: 'success', scheduled: 'info' }

const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'draft', label: 'Draft' },
  { value: 'published', label: 'Published' },
  { value: 'scheduled', label: 'Scheduled' },
]

export function BlogPostsListPage() {
  const [view, setView] = useState('active')
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [featuredOnly, setFeaturedOnly] = useState(false)
  const [formTarget, setFormTarget] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)

  const toast = useToast()

  useEffect(() => {
    const id = setTimeout(() => setSearch(searchInput), 400)
    return () => clearTimeout(id)
  }, [searchInput])

  useEffect(() => setPage(1), [search, statusFilter, categoryFilter, featuredOnly, view])

  const { data: categoriesPage } = useBlogCategoriesList({ per_page: 100 })

  const params = useMemo(
    () => ({
      page,
      per_page: PER_PAGE,
      search: search || undefined,
      'filter[status]': view === 'active' ? statusFilter || undefined : undefined,
      'filter[category]': categoryFilter || undefined,
      'filter[is_featured]': featuredOnly ? 1 : undefined,
    }),
    [page, search, statusFilter, categoryFilter, featuredOnly, view],
  )

  const activeQuery = useBlogPostsList(params)
  const trashedQuery = useTrashedBlogPosts(params)
  const query = view === 'active' ? activeQuery : trashedQuery

  const deletePost = useDeleteBlogPost()
  const restorePost = useRestoreBlogPost()
  const reorderPosts = useReorderBlogPosts()

  const posts = query.data?.data ?? []
  const meta = query.data?.meta
  const isTrashed = view === 'trashed'
  const canReorder = !isTrashed && !search && !statusFilter && !categoryFilter && !featuredOnly

  const runDelete = () => {
    deletePost.mutate(confirmDelete.uuid, {
      onSuccess: () => {
        toast.success('Post deleted', `"${confirmDelete.title}" moved to trash.`)
        setConfirmDelete(null)
      },
      onError: () => toast.error('Delete failed', 'Please try again.'),
    })
  }

  const handleRestore = (post) => {
    restorePost.mutate(post.uuid, {
      onSuccess: () => toast.success('Post restored', `"${post.title}" is active again.`),
      onError: () => toast.error('Restore failed', 'Please try again.'),
    })
  }

  const move = (index, direction) => {
    const target = index + direction
    if (target < 0 || target >= posts.length) return
    const reordered = [...posts]
    ;[reordered[index], reordered[target]] = [reordered[target], reordered[index]]
    reorderPosts.mutate(
      reordered.map((p) => p.uuid),
      { onError: () => toast.error('Reorder failed', 'Please try again.') },
    )
  }

  const categories = categoriesPage?.data ?? []

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Blog Posts</h1>
          <p className="mt-1 text-sm text-gray-500">Write and manage articles for the salon's blog</p>
        </div>
        {!isTrashed && (
          <Button leadingIcon={Plus} onClick={() => setFormTarget({ post: null })}>
            New Post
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
          <div className="flex flex-wrap items-center gap-3">
            <SearchBar value={searchInput} onChange={setSearchInput} placeholder="Search posts…" className="sm:max-w-xs" />
            {!isTrashed && (
              <>
                <Select options={STATUS_FILTER_OPTIONS} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="sm:max-w-[10rem]" />
                <Select
                  options={[{ value: '', label: 'All categories' }, ...categories.map((c) => ({ value: c.uuid, label: c.name }))]}
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="sm:max-w-[10rem]"
                />
                <button
                  type="button"
                  onClick={() => setFeaturedOnly((v) => !v)}
                  className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium ${featuredOnly ? 'border-primary bg-primary-tint text-primary-hover' : 'border-gray-300 text-gray-600 hover:bg-gray-50'}`}
                >
                  <Star size={14} className={featuredOnly ? 'fill-primary' : ''} /> Featured only
                </button>
              </>
            )}
          </div>

          {query.isLoading ? (
            <SkeletonTable rows={PER_PAGE} columns={7} />
          ) : posts.length === 0 ? (
            <EmptyState
              title={isTrashed ? 'Trash is empty' : 'No posts found'}
              description={isTrashed ? undefined : 'Try adjusting your search or filters, or write a new post.'}
            />
          ) : (
            <Table>
              <Table.Head>
                <Table.Row>
                  <Table.HeaderCell>Post</Table.HeaderCell>
                  <Table.HeaderCell>Category</Table.HeaderCell>
                  <Table.HeaderCell>Status</Table.HeaderCell>
                  <Table.HeaderCell>Publish Date</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Actions</Table.HeaderCell>
                </Table.Row>
              </Table.Head>
              <Table.Body>
                {posts.map((post, index) => (
                  <Table.Row key={post.uuid}>
                    <Table.Cell>
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gray-100">
                          {post.featured_image_url ? (
                            <img src={post.featured_image_url} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <ImageOff size={16} className="text-gray-300" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 font-medium text-gray-900">
                            {post.title}
                            {post.is_featured && <Star size={13} className="fill-primary text-primary" aria-label="Featured" />}
                          </div>
                          <div className="truncate text-xs text-gray-400">/{post.slug}</div>
                        </div>
                      </div>
                    </Table.Cell>
                    <Table.Cell>{post.category?.name ?? '—'}</Table.Cell>
                    <Table.Cell>
                      <Badge variant={STATUS_VARIANT[post.status]}>{post.status}</Badge>
                      {post.is_due && (
                        <Badge variant="warning" className="ml-1">
                          <Clock size={10} className="mr-0.5 inline" /> due
                        </Badge>
                      )}
                    </Table.Cell>
                    <Table.Cell>{post.publish_date ? formatDate(post.publish_date) : '—'}</Table.Cell>
                    <Table.Cell>
                      <div className="flex justify-end gap-1">
                        {isTrashed ? (
                          <Button size="sm" variant="ghost" leadingIcon={RotateCcw} onClick={() => handleRestore(post)} isLoading={restorePost.isPending}>
                            Restore
                          </Button>
                        ) : (
                          <>
                            {canReorder && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => move(index, -1)}
                                  disabled={index === 0}
                                  className="rounded-md p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-30"
                                  aria-label={`Move ${post.title} up`}
                                >
                                  <ArrowUp size={15} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => move(index, 1)}
                                  disabled={index === posts.length - 1}
                                  className="rounded-md p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-30"
                                  aria-label={`Move ${post.title} down`}
                                >
                                  <ArrowDown size={15} />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => setFormTarget({ post })}
                              className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                              aria-label={`Edit ${post.title}`}
                            >
                              <Pencil size={16} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(post)}
                              className="rounded-md p-2 text-gray-500 hover:bg-red-50 hover:text-red-600"
                              aria-label={`Delete ${post.title}`}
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

      <BlogPostFormDrawer isOpen={Boolean(formTarget)} onClose={() => setFormTarget(null)} post={formTarget?.post} />

      <Modal
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Delete post?"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={runDelete} isLoading={deletePost.isPending}>
              Delete
            </Button>
          </div>
        }
      >
        {`"${confirmDelete?.title}" will be moved to trash. You can restore it later.`}
      </Modal>
    </div>
  )
}
