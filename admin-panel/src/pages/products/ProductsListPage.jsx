import { useEffect, useMemo, useState } from 'react'
import { Plus, Pencil, Trash2, PackagePlus, Package } from 'lucide-react'
import { Button, Card, Table, Badge, Select, SearchBar, Pagination, SkeletonTable, EmptyState, Modal } from '@/components/ui'
import { ProductFormDrawer } from '@/components/products/ProductFormDrawer'
import { ProductStockDrawer } from '@/components/products/ProductStockDrawer'
import { BranchBadge } from '@/components/branches/BranchBadge'
import { useProductsList, useDeleteProduct } from '@/hooks/useProducts'
import { useBranchFocus } from '@/hooks/useBranches'
import { useToast } from '@/hooks/useToast'
import { formatCurrencyPrecise } from '@/utils/format'

const PER_PAGE = 10

const STOCK_FILTER_OPTIONS = [
  { value: '', label: 'All stock levels' },
  { value: 'low', label: 'Running low' },
  { value: 'out', label: 'Out of stock' },
]

const SALE_FILTER_OPTIONS = [
  { value: '', label: 'On sale or not' },
  { value: '1', label: 'On sale' },
  { value: '0', label: 'Off sale' },
]

/** How many are left, as a badge: counted products show a level, others "Not counted". */
function StockBadge({ product }) {
  if (!product.track_stock) return <Badge variant="default">Not counted</Badge>
  if (product.is_out_of_stock) return <Badge variant="danger">Out of stock</Badge>
  if (product.is_low_stock) return <Badge variant="warning">{product.stock_quantity} left</Badge>
  return <Badge variant="success">{product.stock_quantity} in stock</Badge>
}

/**
 * Products sold over the counter (a nail stone, a polish bottle…): each
 * belongs to one branch with its own price and stock, and is sold at that
 * branch's till next to services and deals. The Super Admin sees every branch
 * (or the one open in the top bar) and picks the branch when adding; a Branch
 * Admin manages their own.
 */
export function ProductsListPage() {
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [stockFilter, setStockFilter] = useState('')
  const [saleFilter, setSaleFilter] = useState('')
  const [formTarget, setFormTarget] = useState(null)
  const [stockTargetUuid, setStockTargetUuid] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)

  const toast = useToast()
  const { showBranchColumn, selectedBranch } = useBranchFocus()

  useEffect(() => {
    const id = setTimeout(() => setSearch(searchInput), 400)
    return () => clearTimeout(id)
  }, [searchInput])

  useEffect(() => setPage(1), [search, stockFilter, saleFilter])

  const params = useMemo(
    () => ({ page, per_page: PER_PAGE, search: search || undefined, 'filter[stock]': stockFilter || undefined, 'filter[is_active]': saleFilter || undefined }),
    [page, search, stockFilter, saleFilter],
  )

  const query = useProductsList(params)
  const deleteProduct = useDeleteProduct()

  const products = query.data?.data ?? []
  const meta = query.data?.meta
  // The stock drawer follows the list, so its number updates the moment a change is recorded.
  const stockTarget = products.find((p) => p.uuid === stockTargetUuid) ?? null

  const runDelete = () => {
    deleteProduct.mutate(confirmDelete.uuid, {
      onSuccess: () => {
        toast.success('Product deleted', `"${confirmDelete.name}" is off the till. Its stock history is kept.`)
        setConfirmDelete(null)
      },
      onError: () => toast.error('Delete failed', 'Please try again.'),
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Products</h1>
          <p className="mt-1 text-sm text-gray-500">
            {selectedBranch
              ? `Sold at ${selectedBranch.name}'s till — each with its own price and stock`
              : 'Things sold over the counter — each branch has its own price and stock'}
          </p>
        </div>
        <Button leadingIcon={Plus} onClick={() => setFormTarget({ product: null })}>
          New Product
        </Button>
      </div>

      <Card>
        <Card.Body className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <SearchBar value={searchInput} onChange={setSearchInput} placeholder="Search by name or code…" className="sm:max-w-xs" />
            <Select options={STOCK_FILTER_OPTIONS} value={stockFilter} onChange={(e) => setStockFilter(e.target.value)} className="sm:max-w-[11rem]" />
            <Select options={SALE_FILTER_OPTIONS} value={saleFilter} onChange={(e) => setSaleFilter(e.target.value)} className="sm:max-w-[11rem]" />
          </div>

          {query.isLoading ? (
            <SkeletonTable rows={PER_PAGE} columns={6} />
          ) : products.length === 0 ? (
            <EmptyState title="No products found" description="Try adjusting your search or filters, or add a product to sell at the till." />
          ) : (
            <Table>
              <Table.Head>
                <Table.Row>
                  <Table.HeaderCell>Product</Table.HeaderCell>
                  {showBranchColumn && <Table.HeaderCell>Branch</Table.HeaderCell>}
                  <Table.HeaderCell>Price</Table.HeaderCell>
                  <Table.HeaderCell>Stock</Table.HeaderCell>
                  <Table.HeaderCell>At the till</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Actions</Table.HeaderCell>
                </Table.Row>
              </Table.Head>
              <Table.Body>
                {products.map((product) => (
                  <Table.Row key={product.uuid}>
                    <Table.Cell>
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gray-100">
                          {product.image_url ? <img src={product.image_url} alt="" className="h-full w-full object-cover" /> : <Package size={18} className="text-gray-300" />}
                        </div>
                        <div className="min-w-0">
                          <div className="font-medium text-gray-900">{product.name}</div>
                          <div className="truncate text-xs text-gray-400">{product.sku ? `Code ${product.sku}` : '—'}</div>
                        </div>
                      </div>
                    </Table.Cell>
                    {showBranchColumn && (
                      <Table.Cell>
                        <BranchBadge branch={product.branch} />
                      </Table.Cell>
                    )}
                    <Table.Cell>{formatCurrencyPrecise(product.price)}</Table.Cell>
                    <Table.Cell>
                      <StockBadge product={product} />
                    </Table.Cell>
                    <Table.Cell>
                      <Badge variant={product.is_active ? 'success' : 'default'}>{product.is_active ? 'On sale' : 'Off sale'}</Badge>
                    </Table.Cell>
                    <Table.Cell>
                      <div className="flex justify-end gap-1">
                        {product.track_stock && (
                          <button
                            type="button"
                            onClick={() => setStockTargetUuid(product.uuid)}
                            className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                            aria-label={`Restock or adjust stock of ${product.name}`}
                            title="Restock / Adjust stock & history"
                          >
                            <PackagePlus size={16} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setFormTarget({ product })}
                          className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                          aria-label={`Edit ${product.name}`}
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(product)}
                          className="rounded-md p-2 text-gray-500 hover:bg-red-50 hover:text-red-600"
                          aria-label={`Delete ${product.name}`}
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

          {meta && meta.last_page > 1 && <Pagination currentPage={meta.current_page} totalPages={meta.last_page} onPageChange={setPage} />}
        </Card.Body>
      </Card>

      <ProductFormDrawer isOpen={Boolean(formTarget)} onClose={() => setFormTarget(null)} product={formTarget?.product} />
      <ProductStockDrawer isOpen={Boolean(stockTarget)} onClose={() => setStockTargetUuid(null)} product={stockTarget} />

      <Modal
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Delete product?"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={runDelete} isLoading={deleteProduct.isPending}>
              Delete
            </Button>
          </div>
        }
      >
        {`"${confirmDelete?.name}" will no longer be sold at the till. Bills that already sold it, and its stock history, are kept.`}
      </Modal>
    </div>
  )
}
