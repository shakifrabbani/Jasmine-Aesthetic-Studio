import { useState } from 'react'
import { Plus, Pencil, Trash2, RotateCcw, Power, PowerOff, ArrowUp, ArrowDown } from 'lucide-react'
import { Button, Card, Table, Badge, SkeletonTable, EmptyState, Modal } from '@/components/ui'
import { FeatureItemFormDrawer } from '@/components/website-cms/FeatureItemFormDrawer'
import {
  useFeatureItemsList,
  useTrashedFeatureItems,
  useDeleteFeatureItem,
  useRestoreFeatureItem,
  useActivateFeatureItem,
  useDeactivateFeatureItem,
  useReorderFeatureItems,
} from '@/hooks/useFeatureItems'
import { useToast } from '@/hooks/useToast'

const STATUS_VARIANT = { active: 'success', inactive: 'default' }

/**
 * Embeddable list+CRUD section for one `feature_items` group — used by both
 * the About page ("Features") and the Why Choose Us page ("Reasons"), since
 * they're the same backend entity distinguished only by `group`.
 */
export function FeatureItemsManager({ group, title, itemLabel = 'Item' }) {
  const [showTrashed, setShowTrashed] = useState(false)
  const [formTarget, setFormTarget] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)
  const toast = useToast()

  const params = { per_page: 50, 'filter[group]': group }
  const activeQuery = useFeatureItemsList(params)
  const trashedQuery = useTrashedFeatureItems(params)
  const query = showTrashed ? trashedQuery : activeQuery

  const deleteItem = useDeleteFeatureItem()
  const restoreItem = useRestoreFeatureItem()
  const activateItem = useActivateFeatureItem()
  const deactivateItem = useDeactivateFeatureItem()
  const reorderItems = useReorderFeatureItems()

  const items = query.data?.data ?? []

  const runDelete = () => {
    deleteItem.mutate(confirmDelete.uuid, {
      onSuccess: () => {
        toast.success(`${itemLabel} deleted`, 'Moved to trash.')
        setConfirmDelete(null)
      },
      onError: () => toast.error('Delete failed', 'Please try again.'),
    })
  }

  const handleRestore = (item) => {
    restoreItem.mutate(item.uuid, {
      onSuccess: () => toast.success(`${itemLabel} restored`, 'It is active again.'),
      onError: () => toast.error('Restore failed', 'Please try again.'),
    })
  }

  const handleToggleStatus = (item) => {
    const mutation = item.status === 'active' ? deactivateItem : activateItem
    mutation.mutate(item.uuid, {
      onSuccess: () => toast.success(item.status === 'active' ? `${itemLabel} deactivated` : `${itemLabel} activated`),
      onError: () => toast.error('Update failed', 'Please try again.'),
    })
  }

  const move = (index, direction) => {
    const target = index + direction
    if (target < 0 || target >= items.length) return
    const reordered = [...items]
    ;[reordered[index], reordered[target]] = [reordered[target], reordered[index]]
    reorderItems.mutate(
      reordered.map((i) => i.uuid),
      { onError: () => toast.error('Reorder failed', 'Please try again.') },
    )
  }

  return (
    <Card>
      <Card.Body className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-gray-900">{title}</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowTrashed((v) => !v)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium ${showTrashed ? 'bg-primary text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
            >
              {showTrashed ? 'Showing trashed' : 'Show trashed'}
            </button>
            {!showTrashed && (
              <Button size="sm" leadingIcon={Plus} onClick={() => setFormTarget({ item: null })}>
                Add {itemLabel}
              </Button>
            )}
          </div>
        </div>

        {query.isLoading ? (
          <SkeletonTable rows={3} columns={3} />
        ) : items.length === 0 ? (
          <EmptyState title={showTrashed ? 'Trash is empty' : `No ${itemLabel.toLowerCase()}s yet`} />
        ) : (
          <Table>
            <Table.Head>
              <Table.Row>
                <Table.HeaderCell>{itemLabel}</Table.HeaderCell>
                <Table.HeaderCell>Status</Table.HeaderCell>
                <Table.HeaderCell className="text-right">Actions</Table.HeaderCell>
              </Table.Row>
            </Table.Head>
            <Table.Body>
              {items.map((item, index) => (
                <Table.Row key={item.uuid}>
                  <Table.Cell>
                    <div className="font-medium text-gray-900">{item.title}</div>
                    {item.description && <div className="mt-0.5 line-clamp-1 max-w-md text-xs text-gray-400">{item.description}</div>}
                  </Table.Cell>
                  <Table.Cell>
                    <Badge variant={STATUS_VARIANT[item.status]}>{item.status}</Badge>
                  </Table.Cell>
                  <Table.Cell>
                    <div className="flex justify-end gap-1">
                      {showTrashed ? (
                        <Button size="sm" variant="ghost" leadingIcon={RotateCcw} onClick={() => handleRestore(item)} isLoading={restoreItem.isPending}>
                          Restore
                        </Button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => move(index, -1)}
                            disabled={index === 0}
                            className="rounded-md p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-30"
                            aria-label={`Move ${item.title} up`}
                          >
                            <ArrowUp size={15} />
                          </button>
                          <button
                            type="button"
                            onClick={() => move(index, 1)}
                            disabled={index === items.length - 1}
                            className="rounded-md p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-30"
                            aria-label={`Move ${item.title} down`}
                          >
                            <ArrowDown size={15} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(item)}
                            className={`rounded-md p-2 hover:bg-gray-100 ${item.status === 'active' ? 'text-amber-600' : 'text-green-600'}`}
                            aria-label={item.status === 'active' ? `Deactivate ${item.title}` : `Activate ${item.title}`}
                          >
                            {item.status === 'active' ? <PowerOff size={16} /> : <Power size={16} />}
                          </button>
                          <button
                            type="button"
                            onClick={() => setFormTarget({ item })}
                            className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                            aria-label={`Edit ${item.title}`}
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(item)}
                            className="rounded-md p-2 text-gray-500 hover:bg-red-50 hover:text-red-600"
                            aria-label={`Delete ${item.title}`}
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
      </Card.Body>

      <FeatureItemFormDrawer isOpen={Boolean(formTarget)} onClose={() => setFormTarget(null)} item={formTarget?.item} group={group} itemLabel={itemLabel} />

      <Modal
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title={`Delete ${itemLabel.toLowerCase()}?`}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={runDelete} isLoading={deleteItem.isPending}>
              Delete
            </Button>
          </div>
        }
      >
        This will be moved to trash. You can restore it later.
      </Modal>
    </Card>
  )
}
