import { useEffect, useState } from 'react'
import { Drawer } from '@/components/ui/Drawer'
import { Badge, EmptyState, Pagination, SkeletonTable, Table } from '@/components/ui'
import { useCouponRedemptions } from '@/hooks/useCoupons'
import { formatCurrencyPrecise, formatDateTime } from '@/utils/format'

const PER_PAGE = 15

/**
 * Every use of a coupon: the bill it discounted, the client, the branch and
 * how much it took off. A use whose bill was later voided shows as
 * "given back" — the coupon could be used again — but stays on record.
 */
export function CouponRedemptionsDrawer({ coupon, onClose }) {
  const [page, setPage] = useState(1)
  const query = useCouponRedemptions(coupon?.uuid, { page, per_page: PER_PAGE })

  useEffect(() => setPage(1), [coupon?.uuid])

  const rows = query.data?.data ?? []
  const meta = query.data?.meta

  return (
    <Drawer isOpen={Boolean(coupon)} onClose={onClose} size="lg" title={coupon ? `Coupon ${coupon.code} — uses` : 'Coupon uses'}>
      {query.isLoading ? (
        <SkeletonTable rows={5} columns={5} />
      ) : rows.length === 0 ? (
        <EmptyState title="Not used yet" description="Each bill this coupon discounts at a till is listed here." />
      ) : (
        <div className="space-y-4">
          <Table>
            <Table.Head>
              <Table.Row>
                <Table.HeaderCell>When</Table.HeaderCell>
                <Table.HeaderCell>Bill</Table.HeaderCell>
                <Table.HeaderCell>Client</Table.HeaderCell>
                <Table.HeaderCell>Branch</Table.HeaderCell>
                <Table.HeaderCell className="text-right">Discount</Table.HeaderCell>
              </Table.Row>
            </Table.Head>
            <Table.Body>
              {rows.map((row, index) => (
                <Table.Row key={`${row.invoice?.uuid ?? 'none'}-${index}`}>
                  <Table.Cell>{formatDateTime(row.redeemed_at)}</Table.Cell>
                  <Table.Cell>
                    <span className="font-mono text-sm">{row.invoice?.invoice_number ?? '—'}</span>
                    {row.status === 'reversed' && (
                      <Badge variant="default" className="ml-2" title={`Bill voided ${formatDateTime(row.reversed_at)}`}>
                        voided · given back
                      </Badge>
                    )}
                  </Table.Cell>
                  <Table.Cell>
                    <p>{row.customer?.name ?? '—'}</p>
                    {row.customer?.phone && <p className="text-xs text-gray-500">{row.customer.phone}</p>}
                  </Table.Cell>
                  <Table.Cell>{row.branch?.name ?? '—'}</Table.Cell>
                  <Table.Cell className="text-right">{formatCurrencyPrecise(row.discount_applied)}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
          {meta && meta.last_page > 1 && <Pagination currentPage={meta.current_page} totalPages={meta.last_page} onPageChange={setPage} />}
        </div>
      )}
    </Drawer>
  )
}
