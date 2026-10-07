import { useState } from 'react'
import { Plus, Pencil, Trash2, ArrowUp, ArrowDown } from 'lucide-react'
import { Button, Card, Table, SkeletonTable, EmptyState, Modal } from '@/components/ui'
import { FooterLinkFormDrawer } from '@/components/website-cms/FooterLinkFormDrawer'
import { useFooterLinksList, useDeleteFooterLink, useReorderFooterLinks } from '@/hooks/useFooterLinks'
import { useToast } from '@/hooks/useToast'

function FooterLinkGroupManager({ group, title }) {
  const [formTarget, setFormTarget] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)
  const toast = useToast()

  const query = useFooterLinksList({ per_page: 50, 'filter[group]': group })
  const deleteLink = useDeleteFooterLink()
  const reorderLinks = useReorderFooterLinks()

  const links = query.data?.data ?? []

  const runDelete = () => {
    deleteLink.mutate(confirmDelete.uuid, {
      onSuccess: () => {
        toast.success('Link deleted')
        setConfirmDelete(null)
      },
      onError: () => toast.error('Delete failed', 'Please try again.'),
    })
  }

  const move = (index, direction) => {
    const target = index + direction
    if (target < 0 || target >= links.length) return
    const reordered = [...links]
    ;[reordered[index], reordered[target]] = [reordered[target], reordered[index]]
    reorderLinks.mutate(
      reordered.map((l) => l.uuid),
      { onError: () => toast.error('Reorder failed', 'Please try again.') },
    )
  }

  return (
    <Card>
      <Card.Body className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-gray-900">{title}</h2>
          <Button size="sm" leadingIcon={Plus} onClick={() => setFormTarget({ link: null })}>
            Add Link
          </Button>
        </div>

        {query.isLoading ? (
          <SkeletonTable rows={3} columns={2} />
        ) : links.length === 0 ? (
          <EmptyState title="No links yet" />
        ) : (
          <Table>
            <Table.Head>
              <Table.Row>
                <Table.HeaderCell>Label</Table.HeaderCell>
                <Table.HeaderCell>URL</Table.HeaderCell>
                <Table.HeaderCell className="text-right">Actions</Table.HeaderCell>
              </Table.Row>
            </Table.Head>
            <Table.Body>
              {links.map((link, index) => (
                <Table.Row key={link.uuid}>
                  <Table.Cell className="font-medium text-gray-900">{link.label}</Table.Cell>
                  <Table.Cell className="text-gray-500">{link.url}</Table.Cell>
                  <Table.Cell>
                    <div className="flex justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => move(index, -1)}
                        disabled={index === 0}
                        className="rounded-md p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-30"
                        aria-label={`Move ${link.label} up`}
                      >
                        <ArrowUp size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => move(index, 1)}
                        disabled={index === links.length - 1}
                        className="rounded-md p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-30"
                        aria-label={`Move ${link.label} down`}
                      >
                        <ArrowDown size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormTarget({ link })}
                        className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                        aria-label={`Edit ${link.label}`}
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(link)}
                        className="rounded-md p-2 text-gray-500 hover:bg-red-50 hover:text-red-600"
                        aria-label={`Delete ${link.label}`}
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
      </Card.Body>

      <FooterLinkFormDrawer isOpen={Boolean(formTarget)} onClose={() => setFormTarget(null)} link={formTarget?.link} group={group} />

      <Modal
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Delete link?"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={runDelete} isLoading={deleteLink.isPending}>
              Delete
            </Button>
          </div>
        }
      >
        {`"${confirmDelete?.label}" will be removed from the footer.`}
      </Modal>
    </Card>
  )
}

export function FooterLinksPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Footer Links</h1>
        <p className="mt-1 text-sm text-gray-500">
          Quick Links and Services Links shown in the public site's footer. Social links are managed on the Website Settings page.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <FooterLinkGroupManager group="quick_links" title="Quick Links" />
        <FooterLinkGroupManager group="services_links" title="Services Links" />
      </div>
    </div>
  )
}
