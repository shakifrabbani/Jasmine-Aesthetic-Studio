import { useMemo, useState } from 'react'
import { Eye, EyeOff, Pencil, Plus, RotateCcw, Store, Tag, Trash2 } from 'lucide-react'
import { Alert, Badge, Button, Card, EmptyState, Modal, SearchBar, Select, SkeletonTable, Table, Tabs } from '@/components/ui'
import { ServiceFormDrawer } from '@/components/services/ServiceFormDrawer'
import { BranchPriceModal } from '@/components/branch-menu/BranchPriceModal'
import { useServicesList, useDeleteService, useUpdateBranchSettings, useResetBranchSettings } from '@/hooks/useServices'
import { useBranchFocus } from '@/hooks/useBranches'
import { ChooseBranchPrompt } from '@/components/branches/ChooseBranchPrompt'
import { useRole } from '@/hooks/useRole'
import { useToast } from '@/hooks/useToast'
import { formatCurrencyPrecise } from '@/utils/format'

const DEALS_CATEGORY = 'Deals & Packages'

const TABS = [
  { value: 'services', label: 'Services' },
  { value: 'deals', label: 'Deals & Packages' },
]

const SHOW_OPTIONS = [
  { value: '', label: 'Everything' },
  { value: 'salon', label: 'Salon menu items' },
  { value: 'branch', label: 'Only at this branch' },
  { value: 'own-price', label: 'With this branch’s price' },
  { value: 'hidden', label: 'Hidden at this branch' },
]

function matchesShow(item, show) {
  switch (show) {
    case 'salon':
      return item.scope === 'salon'
    case 'branch':
      return item.scope === 'branch'
    case 'own-price':
      return Boolean(item.at_branch?.has_price_override)
    case 'hidden':
      return Boolean(item.at_branch?.is_hidden)
    default:
      return true
  }
}

/**
 * One branch's menu — what clients can book there (website, POS, admin).
 *
 * - Salon-menu items come from the Super Admin (the website's default menu,
 *   offered at every branch). Here a branch can give one its own price or
 *   hide it — only at this branch.
 * - Items "only at this branch" are the branch's own: add, edit, delete.
 *
 * A Branch Admin always sees their own branch; the Super Admin sees the
 * branch the topbar switcher is focused on.
 */
export function BranchMenuPage() {
  const { isSuperAdmin } = useRole()
  const { selectedBranch } = useBranchFocus()

  if (!selectedBranch) {
    return <ChooseBranchPrompt title="Branch Menus" description="Each branch's menu is managed one branch at a time. Choose a branch:" />
  }

  return <BranchMenu branch={selectedBranch} isSuperAdmin={isSuperAdmin} />
}

function BranchMenu({ branch, isSuperAdmin }) {
  const toast = useToast()
  const [tab, setTab] = useState('services')
  const [search, setSearch] = useState('')
  const [show, setShow] = useState('')
  const [formTarget, setFormTarget] = useState(null) // { service: null|Service }
  const [priceTarget, setPriceTarget] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)

  const isDeals = tab === 'deals'
  // A salon-menu item opened for editing (Super Admin only) gets the full
  // salon form; the branch's own items get the shorter branch one.
  const editingSalonItem = formTarget?.service?.scope === 'salon'
  const query = useServicesList({ include_hidden: 1, per_page: 500, 'filter[category]': isDeals ? DEALS_CATEGORY : undefined })
  const updateSettings = useUpdateBranchSettings()
  const resetSettings = useResetBranchSettings()
  const deleteService = useDeleteService()

  const items = useMemo(() => {
    const term = search.trim().toLowerCase()
    return (query.data?.data ?? [])
      .filter((item) => matchesShow(item, show))
      .filter((item) => !term || item.name.toLowerCase().includes(term) || (item.category ?? '').toLowerCase().includes(term))
  }, [query.data, search, show])

  const all = query.data?.data ?? []
  const ownCount = all.filter((item) => item.scope === 'branch').length
  const hiddenCount = all.filter((item) => item.at_branch?.is_hidden).length
  const entity = isDeals ? 'Deal' : 'Service'

  const toggleHidden = (item) => {
    const hide = !item.at_branch?.is_hidden
    updateSettings.mutate(
      { uuid: item.uuid, values: { is_hidden: hide } },
      {
        onSuccess: () => toast.success(hide ? 'Hidden at this branch' : 'Back on this branch’s menu', `"${item.name}" ${hide ? 'is no longer offered' : 'is offered again'} at ${branch.name}.`),
        onError: (error) => toast.error('Update failed', error?.response?.data?.message ?? 'Please try again.'),
      },
    )
  }

  const reset = (item) => {
    resetSettings.mutate(item.uuid, {
      onSuccess: () => toast.success('Back to the salon menu', `"${item.name}" uses the salon price and is offered at ${branch.name}.`),
      onError: (error) => toast.error('Reset failed', error?.response?.data?.message ?? 'Please try again.'),
    })
  }

  const runDelete = () => {
    deleteService.mutate(confirmDelete.uuid, {
      onSuccess: () => {
        toast.success(`${entity} deleted`, `"${confirmDelete.name}" is no longer on ${branch.name}'s menu.`)
        setConfirmDelete(null)
      },
      onError: (error) => {
        toast.error('Delete failed', error?.response?.data?.message ?? 'Please try again.')
        setConfirmDelete(null)
      },
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold text-gray-900">
            <Store size={22} className="text-primary" /> {branch.name} — Menu
          </h1>
          <p className="mt-1 text-sm text-gray-500">What clients can book at {branch.name}: on the website, at the POS till and in this panel.</p>
        </div>
        <Button leadingIcon={Plus} onClick={() => setFormTarget({ service: null })}>
          Add {isDeals ? 'deal' : 'service'}
        </Button>
      </div>

      <Alert variant="info" title="How the menu works">
        <strong>Salon menu</strong> items come from the {isSuperAdmin ? 'Services / Deals pages' : 'Super Admin'} — the website&apos;s default menu,
        offered at every branch. {isSuperAdmin ? (
          <>
            <strong>Edit</strong> changes one for the whole salon; the price tag gives it <strong>{branch.name}&apos;s own price</strong>, and the eye{' '}
            <strong>hides</strong> it at {branch.name} only.
          </>
        ) : (
          <>
            <strong>Edit</strong> one to give it <strong>{branch.name}&apos;s own price</strong> or to stop offering it at {branch.name} only.
          </>
        )}{' '}
        Items <strong>only at this branch</strong> are yours to add, edit and delete.
      </Alert>

      <Card>
        <Card.Body className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Tabs tabs={TABS} active={tab} onChange={setTab} />
            <p className="text-xs text-gray-500">
              {all.length} on the menu · {ownCount} only here · {hiddenCount} hidden
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <SearchBar value={search} onChange={setSearch} placeholder={`Search ${isDeals ? 'deals' : 'services'}…`} className="sm:max-w-xs" />
            <Select options={SHOW_OPTIONS} value={show} onChange={(e) => setShow(e.target.value)} className="sm:max-w-[14rem]" />
          </div>

          {query.isLoading ? (
            <SkeletonTable rows={6} columns={5} />
          ) : items.length === 0 ? (
            <EmptyState
              title={all.length === 0 ? `No ${isDeals ? 'deals' : 'services'} yet` : 'Nothing matches'}
              description={all.length === 0 ? `Add one only ${branch.name} offers.` : 'Try another search or filter.'}
              action={<Button leadingIcon={Plus} onClick={() => setFormTarget({ service: null })}>Add {isDeals ? 'deal' : 'service'}</Button>}
            />
          ) : (
            <Table>
              <Table.Head>
                <Table.Row>
                  <Table.HeaderCell>{entity}</Table.HeaderCell>
                  <Table.HeaderCell>Menu</Table.HeaderCell>
                  <Table.HeaderCell>Price here</Table.HeaderCell>
                  <Table.HeaderCell>Duration</Table.HeaderCell>
                  <Table.HeaderCell>Status</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Actions</Table.HeaderCell>
                </Table.Row>
              </Table.Head>
              <Table.Body>
                {items.map((item) => {
                  const isOwn = item.scope === 'branch'
                  const isHidden = Boolean(item.at_branch?.is_hidden)
                  const hasOwnPrice = Boolean(item.at_branch?.has_price_override)
                  const isLive = item.status === 'published'

                  return (
                    <Table.Row key={item.uuid} className={isHidden ? 'opacity-60' : undefined}>
                      <Table.Cell>
                        <p className="font-medium text-gray-900">{item.name}</p>
                        <p className="text-xs text-gray-500">{item.category}</p>
                      </Table.Cell>
                      <Table.Cell>
                        {isOwn ? <Badge variant="primary">Only at {branch.name}</Badge> : <Badge variant="info">Salon menu</Badge>}
                      </Table.Cell>
                      <Table.Cell>
                        <p className="font-medium text-gray-900">{formatCurrencyPrecise(item.effective_price)}</p>
                        {hasOwnPrice && (
                          <p className="text-xs text-gray-500">
                            Salon: {formatCurrencyPrecise(item.base_discount_price ?? item.base_price)}
                          </p>
                        )}
                        {!hasOwnPrice && item.discount_price != null && <p className="text-xs text-gray-400 line-through">{formatCurrencyPrecise(item.price)}</p>}
                      </Table.Cell>
                      <Table.Cell className="text-sm text-gray-600">{item.duration_minutes ? `${item.duration_minutes} min` : '—'}</Table.Cell>
                      <Table.Cell>
                        {isHidden ? (
                          <Badge variant="warning">Hidden here</Badge>
                        ) : !isLive ? (
                          <Badge variant="default">{isOwn ? 'Not live (draft)' : 'Not live on the salon menu'}</Badge>
                        ) : (
                          <Badge variant="success">Offered</Badge>
                        )}
                        {hasOwnPrice && !isHidden && <Badge variant="primary" className="ml-1">Own price</Badge>}
                      </Table.Cell>
                      <Table.Cell>
                        <div className="flex justify-end gap-1">
                          {isOwn ? (
                            <>
                              <IconAction icon={Pencil} text="Edit" label={`Edit ${item.name}`} onClick={() => setFormTarget({ service: item })} />
                              <IconAction icon={Trash2} label={`Delete ${item.name}`} tone="danger" onClick={() => setConfirmDelete(item)} />
                            </>
                          ) : (
                            <>
                              {/* The salon menu is the Super Admin's to edit; a Branch Admin edits what their branch charges and offers. */}
                              {isSuperAdmin ? (
                                <>
                                  <IconAction icon={Pencil} text="Edit" label={`Edit ${item.name} on the salon menu`} onClick={() => setFormTarget({ service: item })} />
                                  <IconAction icon={Tag} label={`Set ${branch.name}'s price for ${item.name}`} onClick={() => setPriceTarget(item)} />
                                </>
                              ) : (
                                <IconAction icon={Pencil} text="Edit" label={`Edit ${item.name} at ${branch.name}`} onClick={() => setPriceTarget(item)} />
                              )}
                              <IconAction
                                icon={isHidden ? Eye : EyeOff}
                                label={isHidden ? `Offer ${item.name} again at ${branch.name}` : `Hide ${item.name} at ${branch.name}`}
                                tone={isHidden ? 'success' : 'warning'}
                                onClick={() => toggleHidden(item)}
                              />
                              {(isHidden || hasOwnPrice) && <IconAction icon={RotateCcw} label="Back to the salon menu defaults" onClick={() => reset(item)} />}
                            </>
                          )}
                        </div>
                      </Table.Cell>
                    </Table.Row>
                  )
                })}
              </Table.Body>
            </Table>
          )}
        </Card.Body>
      </Card>

      <ServiceFormDrawer
        isOpen={Boolean(formTarget)}
        onClose={() => setFormTarget(null)}
        service={formTarget?.service}
        defaultCategory={isDeals ? DEALS_CATEGORY : undefined}
        entityLabel={entity}
        branchMode={!editingSalonItem}
        branchUuid={isSuperAdmin ? branch.uuid : undefined}
        notice={
          editingSalonItem ? (
            <>
              This {entity.toLowerCase()} is on the <strong>salon menu</strong>: what you save here shows on the website and at every branch. To change
              only what {branch.name} charges, close this and use the price tag button instead.
            </>
          ) : undefined
        }
      />

      {priceTarget && <BranchPriceModal key={priceTarget.uuid} item={priceTarget} branchName={branch.name} onClose={() => setPriceTarget(null)} />}

      <Modal
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title={`Delete ${entity.toLowerCase()}?`}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>Cancel</Button>
            <Button variant="danger" onClick={runDelete} isLoading={deleteService.isPending}>Delete</Button>
          </div>
        }
      >
        <p className="text-sm text-gray-600">
          <strong>{confirmDelete?.name}</strong> comes off {branch.name}&apos;s menu. Past bookings and bills that used it stay on record.
        </p>
      </Modal>
    </div>
  )
}

const TONES = {
  default: 'text-gray-500 hover:bg-gray-100 hover:text-gray-700',
  danger: 'text-gray-500 hover:bg-red-50 hover:text-red-600',
  warning: 'text-gray-500 hover:bg-amber-50 hover:text-amber-600',
  success: 'text-green-600 hover:bg-green-50',
}

/** `text` spells the action out next to the icon, for the one every row is opened for. */
function IconAction({ icon: Icon, label, onClick, tone = 'default', text }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-md p-2 ${text ? 'inline-flex items-center gap-1.5 text-xs font-medium' : ''} ${TONES[tone]}`}
      aria-label={label}
      title={label}
    >
      <Icon size={16} />
      {text}
    </button>
  )
}
