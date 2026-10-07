import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Mail, Phone, MapPin, Cake, Star, Pencil, Save } from 'lucide-react'
import { Card, Badge, Spinner, EmptyState, Textarea, Button } from '@/components/ui'
import { CustomerFormDrawer } from '@/components/customers/CustomerFormDrawer'
import { useCustomerDetail, useUpdateCustomer, useCustomerReviews } from '@/hooks/useCustomers'
import { useCustomerAppointments } from '@/hooks/useAppointments'
import { useToast } from '@/hooks/useToast'
import { formatCurrencyPrecise, formatDate, formatDateTime } from '@/utils/format'
import { ROUTES } from '@/constants/routes'
import { cn } from '@/utils/cn'

const APPOINTMENT_STATUS_VARIANT = { pending: 'warning', approved: 'info', rejected: 'danger', completed: 'success', cancelled: 'default', no_show: 'danger' }
const PAYMENT_VARIANT = { unpaid: 'warning', paid: 'success', refunded: 'default' }
const REVIEW_VARIANT = { pending: 'warning', approved: 'success', rejected: 'danger' }
const TIER_VARIANT = { none: 'default', bronze: 'warning', silver: 'info', gold: 'success' }

const TABS = ['Overview', 'Appointments', 'Services', 'Payments', 'Reviews', 'Notes']

function StatCard({ label, value }) {
  return (
    <div className="rounded-lg border border-gray-100 p-3 text-center">
      <p className="text-xl font-semibold text-gray-900">{value}</p>
      <p className="text-xs text-gray-500">{label}</p>
    </div>
  )
}

function NotesTab({ customer }) {
  const [notes, setNotes] = useState(customer.notes ?? '')
  const updateCustomer = useUpdateCustomer()
  const toast = useToast()

  const save = () => {
    updateCustomer.mutate(
      { uuid: customer.uuid, values: { ...customer, notes, membership_tier: customer.membership_tier, status: customer.status } },
      {
        onSuccess: () => toast.success('Notes saved'),
        onError: () => toast.error('Failed to save notes'),
      },
    )
  }

  return (
    <div>
      <Textarea label="Internal Notes" rows={8} value={notes} onChange={(e) => setNotes(e.target.value)} />
      <Button size="sm" className="mt-3" leadingIcon={Save} onClick={save} isLoading={updateCustomer.isPending}>
        Save notes
      </Button>
    </div>
  )
}

export function CustomerProfilePage() {
  const { uuid } = useParams()
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState('Overview')
  const [editOpen, setEditOpen] = useState(false)

  const { data: customer, isLoading } = useCustomerDetail(uuid)
  const { data: appointments } = useCustomerAppointments(uuid, Boolean(customer))
  const { data: reviews } = useCustomerReviews(uuid, Boolean(customer))

  if (isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    )
  }

  if (!customer) {
    return <EmptyState title="Customer not found" />
  }

  const list = appointments ?? []
  const completed = list.filter((a) => a.status === 'completed')
  const cancelled = list.filter((a) => a.status === 'cancelled' || a.status === 'no_show')
  const totalSpent = completed.reduce((sum, a) => sum + Number(a.price ?? 0), 0)
  const invoiced = list.filter((a) => a.invoice_number)

  return (
    <div className="space-y-4">
      <button type="button" onClick={() => navigate(ROUTES.CUSTOMERS)} className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700">
        <ArrowLeft size={14} /> Back to Customers
      </button>

      <Card>
        <Card.Body className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gray-100 text-lg font-semibold text-gray-500">
              {customer.profile_image_url ? (
                <img src={customer.profile_image_url} alt="" className="h-full w-full object-cover" />
              ) : (
                customer.name?.[0]?.toUpperCase()
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-semibold text-gray-900">{customer.name}</h1>
                <Badge variant={TIER_VARIANT[customer.membership_tier]}>{customer.membership_tier}</Badge>
                <Badge variant={customer.status === 'active' ? 'success' : 'default'}>{customer.status}</Badge>
              </div>
              <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-500">
                <span className="flex items-center gap-1"><Phone size={13} /> {customer.phone}</span>
                {customer.email && <span className="flex items-center gap-1"><Mail size={13} /> {customer.email}</span>}
                {customer.city && <span className="flex items-center gap-1"><MapPin size={13} /> {customer.city}</span>}
                {customer.date_of_birth && <span className="flex items-center gap-1"><Cake size={13} /> {formatDate(customer.date_of_birth)}</span>}
              </div>
            </div>
          </div>
          <Button variant="outline" leadingIcon={Pencil} onClick={() => setEditOpen(true)}>Edit</Button>
        </Card.Body>
      </Card>

      <div className="flex w-fit flex-wrap rounded-lg border border-gray-200 bg-white p-1 text-sm">
        {TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={cn('rounded-md px-3 py-1.5 font-medium transition-colors', activeTab === tab ? 'bg-primary text-white' : 'text-gray-600 hover:bg-gray-100')}
          >
            {tab}
          </button>
        ))}
      </div>

      <Card>
        <Card.Body>
          {activeTab === 'Overview' && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StatCard label="Total Visits" value={list.length} />
                <StatCard label="Completed" value={completed.length} />
                <StatCard label="Cancelled" value={cancelled.length} />
                <StatCard label="Reward Points" value={customer.reward_points} />
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-2">
                <StatCard label="Total Spending" value={formatCurrencyPrecise(totalSpent)} />
                <StatCard label="Reviews Left" value={reviews?.length ?? 0} />
              </div>
              {customer.address && (
                <div className="rounded-lg border border-gray-100 p-3 text-sm">
                  <p className="text-gray-500">Address</p>
                  <p className="mt-0.5 text-gray-800">{customer.address}{customer.city ? `, ${customer.city}` : ''}</p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'Appointments' && (
            !list.length ? (
              <EmptyState title="No appointments yet" />
            ) : (
              <ul className="space-y-2">
                {list.map((a) => (
                  <li key={a.uuid} className="flex items-center justify-between gap-2 rounded-lg border border-gray-100 p-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium text-gray-800">{a.service?.name ?? '—'}</p>
                      <p className="text-xs text-gray-400">{formatDateTime(a.scheduled_at)} · {a.staff?.name ?? 'Unassigned'}</p>
                    </div>
                    <Badge variant={APPOINTMENT_STATUS_VARIANT[a.status]}>{a.status}</Badge>
                  </li>
                ))}
              </ul>
            )
          )}

          {activeTab === 'Services' && (
            !completed.length ? (
              <EmptyState title="No completed services yet" />
            ) : (
              <ul className="space-y-2">
                {completed.map((a) => (
                  <li key={a.uuid} className="flex items-center justify-between gap-2 rounded-lg border border-gray-100 p-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium text-gray-800">{a.service?.name ?? '—'}</p>
                      <p className="text-xs text-gray-400">{formatDate(a.scheduled_at)}</p>
                    </div>
                    <span className="font-medium text-gray-700">{formatCurrencyPrecise(a.price)}</span>
                  </li>
                ))}
              </ul>
            )
          )}

          {activeTab === 'Payments' && (
            !invoiced.length ? (
              <EmptyState title="No invoices yet" description="Issued once an appointment is completed." />
            ) : (
              <ul className="space-y-2">
                {invoiced.map((a) => (
                  <li key={a.uuid} className="flex items-center justify-between gap-2 rounded-lg border border-gray-100 p-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium text-gray-800">{a.invoice_number}</p>
                      <p className="text-xs text-gray-400">{formatDate(a.paid_at ?? a.scheduled_at)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-gray-600">{formatCurrencyPrecise(a.price)}</span>
                      <Badge variant={PAYMENT_VARIANT[a.payment_status]}>{a.payment_status}</Badge>
                    </div>
                  </li>
                ))}
              </ul>
            )
          )}

          {activeTab === 'Reviews' && (
            !reviews?.length ? (
              <EmptyState title="No reviews yet" />
            ) : (
              <ul className="space-y-3">
                {reviews.map((r) => (
                  <li key={r.uuid} className="rounded-lg border border-gray-100 p-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-0.5">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star key={i} size={13} className={i < r.rating ? 'fill-primary text-primary' : 'text-gray-200'} />
                        ))}
                      </div>
                      <Badge variant={REVIEW_VARIANT[r.status]}>{r.status}</Badge>
                    </div>
                    {r.comment && <p className="mt-1.5 text-sm text-gray-700">{r.comment}</p>}
                  </li>
                ))}
              </ul>
            )
          )}

          {activeTab === 'Notes' && <NotesTab customer={customer} />}
        </Card.Body>
      </Card>

      <CustomerFormDrawer isOpen={editOpen} onClose={() => setEditOpen(false)} customer={customer} />
    </div>
  )
}
