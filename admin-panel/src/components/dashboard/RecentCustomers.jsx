import { DashboardLink } from '@/components/dashboard/DashboardLink'
import { ROUTES } from '@/constants/routes'
import { Users } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Table } from '@/components/ui/Table'
import { SkeletonTable } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/ui/EmptyState'
import { formatCurrencyPrecise, formatDate } from '@/utils/format'

export function RecentCustomers({ customers, isLoading }) {
  return (
    <Card className="h-full">
      <Card.Header>
        <Card.Title><DashboardLink allBranches to={ROUTES.CUSTOMERS} className="hover:text-primary-text hover:underline focus-visible:underline">Recent Customers</DashboardLink></Card.Title>
      </Card.Header>
      <Card.Body className="p-0">
        {isLoading ? (
          <div className="p-5">
            <SkeletonTable rows={4} columns={3} />
          </div>
        ) : !customers?.length ? (
          <EmptyState icon={Users} title="No customers yet" />
        ) : (
          <Table className="border-0">
            <Table.Head>
              <Table.Row>
                <Table.HeaderCell>Customer</Table.HeaderCell>
                <Table.HeaderCell>Bookings</Table.HeaderCell>
                <Table.HeaderCell>Spent</Table.HeaderCell>
                <Table.HeaderCell>Joined</Table.HeaderCell>
              </Table.Row>
            </Table.Head>
            <Table.Body>
              {customers.map((customer) => (
                <Table.Row key={customer.uuid}>
                  <Table.Cell>
                    <div className="font-medium text-gray-900">{customer.name}</div>
                    <div className="text-xs text-gray-500">{customer.phone}</div>
                  </Table.Cell>
                  <Table.Cell>{customer.bookings_count ?? 0}</Table.Cell>
                  <Table.Cell>{formatCurrencyPrecise(customer.total_spent)}</Table.Cell>
                  <Table.Cell>{formatDate(customer.created_at)}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        )}
      </Card.Body>
    </Card>
  )
}
