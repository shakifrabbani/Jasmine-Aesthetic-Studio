import { useEffect, useMemo, useState } from 'react'
import { Plus, Pencil, Trash2, RotateCcw, Power, PowerOff, ArrowUp, ArrowDown, ImageOff } from 'lucide-react'
import { Button, Card, Table, Badge, SearchBar, Pagination, SkeletonTable, EmptyState, Modal } from '@/components/ui'
import { HeroSlideFormDrawer } from '@/components/website-cms/HeroSlideFormDrawer'
import {
  useHeroSlidesList,
  useTrashedHeroSlides,
  useDeleteHeroSlide,
  useRestoreHeroSlide,
  useActivateHeroSlide,
  useDeactivateHeroSlide,
  useReorderHeroSlides,
} from '@/hooks/useHeroSlides'
import { useToast } from '@/hooks/useToast'

const PER_PAGE = 10
const STATUS_VARIANT = { active: 'success', inactive: 'default' }

export function HeroSlidesListPage() {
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

  const activeQuery = useHeroSlidesList(params)
  const trashedQuery = useTrashedHeroSlides(params)
  const query = view === 'active' ? activeQuery : trashedQuery
  const isTrashed = view === 'trashed'
  const canReorder = !isTrashed && !search

  const deleteSlide = useDeleteHeroSlide()
  const restoreSlide = useRestoreHeroSlide()
  const activateSlide = useActivateHeroSlide()
  const deactivateSlide = useDeactivateHeroSlide()
  const reorderSlides = useReorderHeroSlides()

  const slides = query.data?.data ?? []
  const meta = query.data?.meta

  const runDelete = () => {
    deleteSlide.mutate(confirmDelete.uuid, {
      onSuccess: () => {
        toast.success('Slide deleted', 'Moved to trash.')
        setConfirmDelete(null)
      },
      onError: () => toast.error('Delete failed', 'Please try again.'),
    })
  }

  const handleRestore = (slide) => {
    restoreSlide.mutate(slide.uuid, {
      onSuccess: () => toast.success('Slide restored', 'It is active again.'),
      onError: () => toast.error('Restore failed', 'Please try again.'),
    })
  }

  const handleToggleStatus = (slide) => {
    const mutation = slide.status === 'active' ? deactivateSlide : activateSlide
    mutation.mutate(slide.uuid, {
      onSuccess: () => toast.success(slide.status === 'active' ? 'Slide deactivated' : 'Slide activated'),
      onError: () => toast.error('Update failed', 'Please try again.'),
    })
  }

  const move = (index, direction) => {
    const target = index + direction
    if (target < 0 || target >= slides.length) return
    const reordered = [...slides]
    ;[reordered[index], reordered[target]] = [reordered[target], reordered[index]]
    reorderSlides.mutate(
      reordered.map((s) => s.uuid),
      { onError: () => toast.error('Reorder failed', 'Please try again.') },
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Hero Slides</h1>
          <p className="mt-1 text-sm text-gray-500">Manage the homepage hero slider shown on the public website</p>
        </div>
        {!isTrashed && (
          <Button leadingIcon={Plus} onClick={() => setFormTarget({ slide: null })}>
            New Slide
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
          <SearchBar value={searchInput} onChange={setSearchInput} placeholder="Search slides…" className="sm:max-w-xs" />

          {query.isLoading ? (
            <SkeletonTable rows={PER_PAGE} columns={4} />
          ) : slides.length === 0 ? (
            <EmptyState
              title={isTrashed ? 'Trash is empty' : 'No hero slides found'}
              description={isTrashed ? undefined : 'Add a slide to populate the homepage hero slider.'}
            />
          ) : (
            <Table>
              <Table.Head>
                <Table.Row>
                  <Table.HeaderCell>Slide</Table.HeaderCell>
                  <Table.HeaderCell>Buttons</Table.HeaderCell>
                  <Table.HeaderCell>Status</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Actions</Table.HeaderCell>
                </Table.Row>
              </Table.Head>
              <Table.Body>
                {slides.map((slide, index) => (
                  <Table.Row key={slide.uuid}>
                    <Table.Cell>
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gray-100">
                          {slide.hero_image_url ? (
                            <img src={slide.hero_image_url} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <ImageOff size={16} className="text-gray-300" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-medium text-gray-900">
                            {slide.heading} {slide.highlighted_heading}
                          </div>
                          {slide.badge_text && <div className="truncate text-xs text-gray-400">{slide.badge_text}</div>}
                        </div>
                      </div>
                    </Table.Cell>
                    <Table.Cell>
                      <div className="text-xs text-gray-600">
                        {[slide.primary_button_text, slide.secondary_button_text].filter(Boolean).join(' · ') || '—'}
                      </div>
                    </Table.Cell>
                    <Table.Cell>
                      <Badge variant={STATUS_VARIANT[slide.status]}>{slide.status}</Badge>
                    </Table.Cell>
                    <Table.Cell>
                      <div className="flex justify-end gap-1">
                        {isTrashed ? (
                          <Button size="sm" variant="ghost" leadingIcon={RotateCcw} onClick={() => handleRestore(slide)} isLoading={restoreSlide.isPending}>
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
                                  aria-label={`Move ${slide.heading} up`}
                                >
                                  <ArrowUp size={15} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => move(index, 1)}
                                  disabled={index === slides.length - 1}
                                  className="rounded-md p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-30"
                                  aria-label={`Move ${slide.heading} down`}
                                >
                                  <ArrowDown size={15} />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(slide)}
                              className={`rounded-md p-2 hover:bg-gray-100 ${slide.status === 'active' ? 'text-amber-600' : 'text-green-600'}`}
                              aria-label={slide.status === 'active' ? `Deactivate ${slide.heading}` : `Activate ${slide.heading}`}
                            >
                              {slide.status === 'active' ? <PowerOff size={16} /> : <Power size={16} />}
                            </button>
                            <button
                              type="button"
                              onClick={() => setFormTarget({ slide })}
                              className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                              aria-label={`Edit ${slide.heading}`}
                            >
                              <Pencil size={16} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(slide)}
                              className="rounded-md p-2 text-gray-500 hover:bg-red-50 hover:text-red-600"
                              aria-label={`Delete ${slide.heading}`}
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

      <HeroSlideFormDrawer isOpen={Boolean(formTarget)} onClose={() => setFormTarget(null)} slide={formTarget?.slide} />

      <Modal
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Delete slide?"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={runDelete} isLoading={deleteSlide.isPending}>
              Delete
            </Button>
          </div>
        }
      >
        This slide will be moved to trash. You can restore it later.
      </Modal>
    </div>
  )
}
