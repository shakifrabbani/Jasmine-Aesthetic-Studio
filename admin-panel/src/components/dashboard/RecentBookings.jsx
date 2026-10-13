import { DashboardLink } from '@/components/dashboard/DashboardLink'
import { ROUTES } from '@/constants/routes'
import { CalendarDays } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Table } from '@/components/ui/Table'
import { Badge } from '@/components/ui/Badge'
import { SkeletonTable } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/ui/EmptyState'
import { formatCurrencyPrecise, formatDateTime } from '@/utils/format'

const STATUS_VARIANT = {
  pending: 'warning',
  completed: 'success',
  cancelled: 'danger',
}

export function RecentBookings({ bookings, isLoading }) {
  return (
    <Card className="h-full">
      <Card.Header>
        <Card.Title><DashboardLink allBranches to={ROUTES.APPOINTMENTS} className="hover:text-primary-text hover:underline focus-visible:underline">Recent Bookings</DashboardLink></Card.Title>
      </Card.Header>
      <Card.Body className="p-0">
        {isLoading ? (
          <div className="p-5">
            <SkeletonTable rows={4} columns={4} />
          </div>
        ) : !bookings?.length ? (
          <EmptyState icon={CalendarDays} title="No bookings yet" />
        ) : (
          <Table className="border-0">
            <Table.Head>
              <Table.Row>
                <Table.HeaderCell>Customer</Table.HeaderCell>
                <Table.HeaderCell>Branch</Table.HeaderCell>
                <Table.HeaderCell>Service</Table.HeaderCell>
                <Table.HeaderCell>Staff</Table.HeaderCell>
                <Table.HeaderCell>When</Table.HeaderCell>
                <Table.HeaderCell>Price</Table.HeaderCell>
                <Table.HeaderCell>Status</Table.HeaderCell>
              </Table.Row>
            </Table.Head>
            <Table.Body>
              {bookings.map((booking) => (
                <Table.Row key={booking.uuid}>
                  <Table.Cell>
                    <div className="font-medium text-gray-900">{booking.customer?.name ?? '—'}</div>
                    <div className="text-xs text-gray-400">{booking.reference}</div>
                  </Table.Cell>
                  <Table.Cell>{booking.branch?.name ?? '?'}</Table.Cell>
                  <Table.Cell>{booking.service?.name ?? '—'}</Table.Cell>
                  <Table.Cell>{booking.staff?.name ?? 'Unassigned'}</Table.Cell>
                  <Table.Cell>{formatDateTime(booking.scheduled_at)}</Table.Cell>
                  <Table.Cell>{formatCurrencyPrecise(booking.price)}</Table.Cell>
                  <Table.Cell>
                    <Badge variant={STATUS_VARIANT[booking.status] ?? 'default'}>
                      {booking.status}
                    </Badge>
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        )}
      </Card.Body>
    </Card>
  )
}
