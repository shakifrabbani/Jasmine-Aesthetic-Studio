import { useEffect, useState } from 'react'
import { BellRing, Check, Pencil, Plus } from 'lucide-react'
import { Alert, Badge, BarChartCard, Button, Card, Checkbox, Drawer, EmptyState, Input, LineChartCard, Pagination, Select, Skeleton, SkeletonTable, Table, Textarea } from '@/components/ui'
import { words } from '@/utils/words'
import { ClinicPageHeader, IconButton } from '@/pages/clinic/ClinicResourcePage'
import { useClinicMutation, useClinicQuery, useClinicReport } from '@/hooks/useClinic'
import { useToast } from '@/hooks/useToast'
import { useRole } from '@/hooks/useRole'
import { PosAppCard } from '@/components/pos/PosAppCard'
import { clinicApi } from '@/services/api/clinic'
import { formatCurrency, formatDateTime, formatNumber, formatRelative } from '@/utils/format'
import { cn } from '@/utils/cn'

const localDate = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
const firstError = (e) => Object.values(e.response?.data?.errors ?? {})[0]?.[0] ?? e.response?.data?.message ?? 'Please try again.'
const fieldErrors = (e) => Object.fromEntries(Object.entries(e.response?.data?.errors ?? {}).map(([k, m]) => [k, m[0]]))

// ---- Reports ----

export function ClinicReportsPage() {
  const [range, setRange] = useState(() => {
    const now = new Date()
    return { from: localDate(new Date(now.getFullYear(), now.getMonth(), 1)), to: localDate(now) }
  })
  const valid = range.from && range.to && range.from <= range.to
  const { data, isLoading, isError } = useClinicReport(valid ? range : { from: range.to || localDate(new Date()), to: range.to || localDate(new Date()) })

  return (
    <div className="space-y-4">
      <ClinicPageHeader title="Reports" hint="Revenue is money received, less refunds.">
        <div className="w-40"><Input type="date" aria-label="From" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} /></div>
        <div className="w-40"><Input type="date" aria-label="To" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} /></div>
      </ClinicPageHeader>
      {!valid && <Alert variant="warning">The first date must be before the last.</Alert>}
      {isError ? <Alert variant="danger">The report could not be loaded.</Alert> : isLoading ? <Skeleton className="h-80 rounded-2xl" /> : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[['Received', formatCurrency(data.revenue)], ['Expenses', formatCurrency(data.expenses)], ['Net', formatCurrency(data.net)], ['Billed', formatCurrency(data.billed)], ['Still due', formatCurrency(data.outstanding)], ['Invoices', formatNumber(data.invoices)], ['New patients', formatNumber(data.new_patients)], ['Appointments', formatNumber(data.appointments.total)], ['Consultations', formatNumber(data.consultations)], ['Sessions done', formatNumber(data.sessions)]].map(([label, value]) => (
              <div key={label} className="rounded-2xl border border-clinic-line bg-white p-4"><p className="text-sm text-gray-500">{label}</p><p className="mt-1 text-xl font-semibold text-gray-900">{value}</p></div>
            ))}
          </div>
          <div className="grid gap-4 xl:grid-cols-2">
            <LineChartCard title="Received per day" data={data.series} xKey="label" lines={[{ key: 'amount', label: 'Received', color: '#7e0f1b' }]} />
            <BarChartCard title="Billed by type" data={data.by_kind.map((k) => ({ ...k, kind: words(k.kind), total: Number(k.total) }))} xKey="kind" bars={[{ key: 'total', label: 'Billed', color: '#45080f' }]} />
          </div>
          <div className="grid gap-4 xl:grid-cols-3">
            <Breakdown title="Received by method" rows={Object.entries(data.by_method).map(([k, v]) => [words(k), formatCurrency(v)])} />
            <Breakdown title="Top treatments" rows={data.top_treatments.map((t) => [t.name, `${t.count}`])} />
            <Breakdown title="Appointments" rows={Object.entries(data.appointments.by_status).filter(([, n]) => n > 0).map(([k, n]) => [words(k), n])} />
          </div>
          {data.stock && <StockReport stock={data.stock} />}
        </>
      )}
    </div>
  )
}

/**
 * Medicines and products: sales over the dates against what they cost (each
 * sale's cost price at the time), purchases (restocks entered with a price),
 * what the shelf holds now, and how much of what the doctors prescribed was given.
 */
function StockReport({ stock }) {
  const sales = (label, s) => [
    [`${label} sold`, `${formatNumber(s.quantity)} · ${formatCurrency(s.sales)}`],
    ['Their cost', formatCurrency(s.cost)],
    ['Profit', formatCurrency(s.margin)],
    ...(s.uncosted > 0 ? [['Sold with no cost price entered', formatCurrency(s.uncosted)]] : []),
  ]
  const { on_hand: shelf } = stock

  return (
    <>
      <h2 className="pt-2 font-display text-lg font-semibold text-gray-900">Medicines &amp; stock</h2>
      <div className="grid gap-4 xl:grid-cols-3">
        <Breakdown title="Medicines (pharmacy)" rows={sales('Medicines', stock.medicines)} />
        <Breakdown title="Products" rows={sales('Products', stock.products)} />
        <Breakdown
          title="Bought in (restocks)"
          rows={[
            ['Units added', formatNumber(stock.purchases.quantity)],
            ['Purchase amount', formatCurrency(stock.purchases.amount)],
          ]}
        />
        <Breakdown
          title="On the shelf now"
          rows={[
            ['Items in stock', `${formatNumber(shelf.items)} · ${formatNumber(shelf.units)} units`],
            ['Value at cost', formatCurrency(shelf.value_at_cost)],
            ['Value at selling price', formatCurrency(shelf.value_at_price)],
            ['Low on stock', formatNumber(shelf.low)],
            ['Expiring in 30 days', formatNumber(shelf.expiring_soon)],
            ['Expired, still on the shelf', formatNumber(shelf.expired)],
          ]}
        />
        <Breakdown
          title="Doctors' prescriptions"
          rows={[
            ['Medicines prescribed', formatNumber(stock.prescriptions.medicines)],
            ['Given in full', formatNumber(stock.prescriptions.given_in_full)],
            ['Still to give (our pharmacy)', formatNumber(stock.prescriptions.still_due)],
          ]}
        />
        <Breakdown title="Best sellers" rows={stock.top.map((t) => [t.name, `${formatNumber(t.quantity)} · ${formatCurrency(t.sales)}`])} />
      </div>
      <p className="text-xs text-gray-500">
        Profit counts only sales whose item had a cost price. Enter the purchase price when restocking (Pharmacy → Stock) to keep it right. Purchases count
        restocks entered with a price.
      </p>
    </>
  )
}

function Breakdown({ title, rows }) {
  return (
    <section className="rounded-2xl border border-clinic-line bg-white p-5">
      <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
      <dl className="mt-3 divide-y divide-gray-100 text-sm">{rows.map(([k, v]) => <div key={k} className="flex justify-between py-2"><dt className="text-gray-600">{k}</dt><dd className="font-medium">{v}</dd></div>)}</dl>
      {rows.length === 0 && <p className="mt-3 text-sm text-gray-500">Nothing in this period.</p>}
    </section>
  )
}

// ---- Notifications ----

export function ClinicNotificationsPage() {
  const { data, isLoading } = useClinicQuery('notifications', clinicApi.notifications)
  const read = useClinicMutation(clinicApi.readNotifications)

  return (
    <div className="space-y-4">
      <ClinicPageHeader title="Notifications">{data?.unread > 0 && <Button variant="outline" leadingIcon={Check} isLoading={read.isPending} onClick={() => read.mutate()}>Mark all read</Button>}</ClinicPageHeader>
      <Card><Card.Body>
        {isLoading ? <SkeletonTable rows={5} columns={2} /> : data?.items.length ? (
          <ul className="divide-y divide-gray-100">
            {data.items.map((n) => (
              <li key={n.uuid} className={cn('flex items-center gap-3 px-2 py-3', !n.read_at && 'bg-primary-tint/50')}>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-white"><BellRing size={16} /></span>
                <span className="min-w-0 flex-1"><span className="block text-sm font-medium text-gray-900">{n.title}</span>{n.body && <span className="block text-xs text-gray-500">{n.body}</span>}</span>
                <span className="shrink-0 text-xs text-gray-500">{formatRelative(n.created_at)}</span>
              </li>
            ))}
          </ul>
        ) : <EmptyState title="No notifications" description="Website bookings and low stock appear here." />}
      </Card.Body></Card>
    </div>
  )
}

// ---- Users ----

const ROLES = [
  { value: 'admin', label: 'Clinic Admin', does: 'Everything in the clinic' },
  { value: 'doctor', label: 'Doctor', does: 'Patients, appointments and all clinical records' },
  { value: 'receptionist', label: 'Receptionist', does: 'Patients, appointments, follow-ups, packages and billing' },
  { value: 'pharmacist', label: 'Pharmacist', does: 'Products, pharmacy, inventory and billing' },
]

export function ClinicUsersPage() {
  const { data, isLoading, isError } = useClinicQuery('users', clinicApi.users)
  const [form, setForm] = useState(null)
  const { isSuperAdmin } = useRole()

  return (
    <div className="space-y-4">
      <ClinicPageHeader title="Users & Permissions" hint="Clinic accounts see the skin clinic only, never the Aesthetic Studio."><Button leadingIcon={Plus} onClick={() => setForm({})}>New account</Button></ClinicPageHeader>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{ROLES.map((r) => <div key={r.value} className="rounded-2xl border border-clinic-line bg-white p-4"><p className="font-semibold text-primary">{r.label}</p><p className="mt-1 text-xs text-gray-600">{r.does}</p></div>)}</div>
      {isSuperAdmin && <PosAppCard isSuperAdmin fromClinic />}
      <Card><Card.Body>
        {isError ? <Alert variant="danger">The accounts could not be loaded.</Alert> : isLoading ? <SkeletonTable rows={4} columns={4} /> : data.length === 0 ? <EmptyState title="No clinic accounts yet" description="Add one for each doctor and member of staff who uses the panel." /> : (
          <div className="overflow-x-auto"><Table>
            <Table.Head><Table.Row>{['Name', 'Role', 'Last sign-in', 'Status', ''].map((h, i) => <Table.HeaderCell key={i}>{h}</Table.HeaderCell>)}</Table.Row></Table.Head>
            <Table.Body>{data.map((u) => (
              <Table.Row key={u.uuid}>
                <Table.Cell><span className="block font-medium text-gray-900">{u.name}</span><span className="block text-xs text-gray-500">{u.email}</span></Table.Cell>
                <Table.Cell><Badge variant="primary">{u.role_label}</Badge></Table.Cell>
                <Table.Cell>{formatDateTime(u.last_login_at)}</Table.Cell>
                <Table.Cell>{u.is_active ? <Badge variant="success">Active</Badge> : <Badge>Off</Badge>}</Table.Cell>
                <Table.Cell><div className="flex justify-end"><IconButton icon={Pencil} label="Edit" onClick={() => setForm(u)} /></div></Table.Cell>
              </Table.Row>
            ))}</Table.Body>
          </Table></div>
        )}
      </Card.Body></Card>
      {form && <UserDrawer user={form} onClose={() => setForm(null)} />}
    </div>
  )
}

function UserDrawer({ user, onClose }) {
  const toast = useToast()
  const [values, setValues] = useState({ name: user.name ?? '', email: user.email ?? '', clinic_role: user.clinic_role ?? 'doctor', password: '', is_active: user.is_active ?? true })
  const [errors, setErrors] = useState({})
  const save = useClinicMutation((v) => clinicApi.saveUser(user.uuid, v))
  const bind = (name) => ({ value: values[name], error: errors[name], onChange: (e) => setValues({ ...values, [name]: e.target.value }) })

  return (
    <Drawer isOpen onClose={onClose} title={user.uuid ? 'Edit account' : 'New clinic account'} footer={<div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" form="clinic-user" isLoading={save.isPending}>Save</Button></div>}>
      <form id="clinic-user" autoComplete="off" className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(values, { onSuccess: () => { toast.success('Account saved'); onClose() }, onError: (err) => { setErrors(fieldErrors(err)); if (!err.response?.data?.errors) toast.error('Not saved', firstError(err)) } }) }}>
        <Input label="Name *" {...bind('name')} />
        <Input label="Email *" type="email" autoComplete="off" {...bind('email')} />
        <Select label="Role *" options={ROLES} {...bind('clinic_role')} />
        <Input label={user.uuid ? 'New password (leave empty to keep)' : 'Password *'} type="password" autoComplete="new-password" helperText="At least 8 characters, with capital and small letters and a number." {...bind('password')} />
        <Checkbox label="Account is active" checked={values.is_active} onChange={(e) => setValues({ ...values, is_active: e.target.checked })} />
      </form>
    </Drawer>
  )
}

// ---- Settings ----

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']

export function ClinicSettingsPage() {
  const toast = useToast()
  const { data, isLoading, isError } = useClinicQuery('settings', clinicApi.settings)
  const save = useClinicMutation(clinicApi.saveSettings)
  const [values, setValues] = useState(null)
  const [errors, setErrors] = useState({})

  useEffect(() => {
    if (data) setValues({ ...data, business_hours: Object.fromEntries(DAYS.map((d) => [d, { closed: false, open: '10:00', close: '20:00', ...data.business_hours?.[d] }])) })
  }, [data])

  if (isError) return <Alert variant="danger">The settings could not be loaded.</Alert>
  if (isLoading || !values) return <Skeleton className="h-96 rounded-2xl" />
  const bind = (name) => ({ value: values[name] ?? '', error: errors[name], onChange: (e) => setValues({ ...values, [name]: e.target.value }) })
  const hours = (day, change) => setValues({ ...values, business_hours: { ...values.business_hours, [day]: { ...values.business_hours[day], ...change } } })

  const submit = (e) => {
    e.preventDefault()
    const payload = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v === '' ? null : v]))
    // An emptied link is cleared, not sent as "".
    payload.social_links = Object.fromEntries(Object.entries(values.social_links ?? {}).map(([k, v]) => [k, v?.trim() || null]))
    save.mutate(payload, { onSuccess: () => { toast.success('Settings saved'); setErrors({}) }, onError: (err) => { setErrors(fieldErrors(err)); toast.error('Not saved', firstError(err)) } })
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <ClinicPageHeader title="Clinic Settings" hint="Shown on the clinic website and on invoices."><Button type="submit" isLoading={save.isPending}>Save settings</Button></ClinicPageHeader>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card><Card.Body className="grid gap-4 sm:grid-cols-2">
          <Input label="Clinic name *" {...bind('name')} /><Input label="Tagline" {...bind('tagline')} />
          <Input label="Phone" {...bind('phone')} /><Input label="WhatsApp" {...bind('whatsapp')} />
          <Input label="Email" type="email" {...bind('email')} /><Input label="City" {...bind('city')} />
          <div className="sm:col-span-2"><Input label="Address" {...bind('address')} /></div>
          <div className="sm:col-span-2"><Textarea label="About the clinic" {...bind('about')} /></div>
          <div className="sm:col-span-2"><Input label="Invoice footer" {...bind('invoice_footer')} /></div>
          {['facebook', 'instagram', 'tiktok', 'youtube'].map((network) => (
            <Input key={network} label={`${network[0].toUpperCase()}${network.slice(1)} page`} type="url" placeholder="https://…" value={values.social_links?.[network] ?? ''} error={errors[`social_links.${network}`]}
              onChange={(e) => setValues({ ...values, social_links: { ...values.social_links, [network]: e.target.value } })} />
          ))}
          <Checkbox label="Take bookings on the website" checked={values.online_booking} onChange={(e) => setValues({ ...values, online_booking: e.target.checked })} />
          <Checkbox label="Show prices on the website" checked={values.show_prices} onChange={(e) => setValues({ ...values, show_prices: e.target.checked })} />
        </Card.Body></Card>
        <Card><Card.Body>
          <h2 className="text-sm font-semibold text-gray-900">Opening hours</h2>
          <ul className="mt-3 space-y-3">{DAYS.map((d) => {
            const h = values.business_hours[d]
            return (
              <li key={d} className="flex flex-wrap items-center gap-3">
                <span className="w-24 text-sm font-medium capitalize">{d}</span>
                <Checkbox label="Closed" checked={Boolean(h.closed)} onChange={(e) => hours(d, { closed: e.target.checked })} />
                {!h.closed && <><div className="w-32"><Input type="time" aria-label={`${d} opens`} value={h.open} onChange={(e) => hours(d, { open: e.target.value })} /></div><div className="w-32"><Input type="time" aria-label={`${d} closes`} value={h.close} error={errors[`business_hours.${d}.close`]} onChange={(e) => hours(d, { close: e.target.value })} /></div></>}
              </li>
            )
          })}</ul>
        </Card.Body></Card>
      </div>
    </form>
  )
}

// ---- Audit log ----

export function ClinicAuditPage() {
  const [page, setPage] = useState(1)
  const { data, isLoading, isError } = useClinicQuery('audit', () => clinicApi.audit({ page }), { params: page })

  return (
    <div className="space-y-4">
      <ClinicPageHeader title="Audit Logs" hint="Who changed what, and when. Medical details are never copied here." />
      <Card><Card.Body className="space-y-4">
        {isError ? <Alert variant="danger">The log could not be loaded.</Alert> : isLoading ? <SkeletonTable rows={10} columns={4} /> : data.data.length === 0 ? <EmptyState title="Nothing yet" /> : (
          <div className="overflow-x-auto"><Table>
            <Table.Head><Table.Row>{['When', 'Who', 'What', 'Changed', 'From'].map((h) => <Table.HeaderCell key={h}>{h}</Table.HeaderCell>)}</Table.Row></Table.Head>
            <Table.Body>{data.data.map((a, i) => (
              <Table.Row key={i}>
                <Table.Cell><span className="whitespace-nowrap">{formatDateTime(a.created_at)}</span></Table.Cell>
                <Table.Cell>{a.user ?? 'Website'}</Table.Cell>
                <Table.Cell>{a.description}</Table.Cell>
                <Table.Cell><span className="text-xs text-gray-500">{a.changed_fields.map(words).join(', ') || '—'}</span></Table.Cell>
                <Table.Cell><span className="text-xs text-gray-500">{a.ip}</span></Table.Cell>
              </Table.Row>
            ))}</Table.Body>
          </Table></div>
        )}
        {data?.meta?.last_page > 1 && <Pagination currentPage={data.meta.current_page} totalPages={data.meta.last_page} onPageChange={setPage} />}
      </Card.Body></Card>
    </div>
  )
}
