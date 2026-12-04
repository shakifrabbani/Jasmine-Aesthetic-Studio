import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Boxes, Pencil, Plus, Trash2 } from 'lucide-react'
import { Alert, Button, Card, Checkbox, Drawer, EmptyState, Input, Modal, Pagination, SearchBar, Select, SkeletonTable, Table } from '@/components/ui'
import { Cell } from '@/components/clinic/ClinicCells'
import { words } from '@/utils/words'
import { formatCurrency } from '@/utils/format'
import { ClinicFormDrawer } from '@/components/clinic/ClinicForm'
import { useClinicAccess, useClinicList, useClinicLookup, useClinicMutation, useClinicQuery, useDebounced } from '@/hooks/useClinic'
import { useToast } from '@/hooks/useToast'
import { clinicApi } from '@/services/api/clinic'
import { CLINIC_RESOURCES } from '@/constants/clinic'
import { formatDateTime } from '@/utils/format'

/** A list filter: fixed options, or (`lookup`) the names of another clinic list, e.g. the categories. */
function FilterSelect({ filter, value, onChange }) {
  const { data = [] } = useClinicLookup(filter.lookup ?? 'categories', {}, Boolean(filter.lookup))
  const options = filter.lookup ? data.map((r) => ({ value: r.name, label: r.name })) : filter.options
  return <Select aria-label={filter.label} className="sm:w-48" value={value} options={[{ value: '', label: filter.label }, ...options]} onChange={(e) => onChange(e.target.value)} />
}

const PER_PAGE = 15

export function ClinicPageHeader({ title, hint, children }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">{title}</h1>
        {hint && <p className="mt-1 text-sm text-gray-500">{hint}</p>}
      </div>
      {children && <div className="flex shrink-0 flex-wrap gap-2">{children}</div>}
    </div>
  )
}

/** The list of any clinic record: search, filters, add, edit and delete. */
export function ClinicResourcePage({ name }) {
  return <ResourceList key={name} config={CLINIC_RESOURCES[name]} />
}

function ResourceList({ config }) {
  const toast = useToast()
  const { can, isAdmin } = useClinicAccess()
  const [page, setPage] = useState(1)
  const [term, setTerm] = useState('')
  const [filters, setFilters] = useState({})
  const [dates, setDates] = useState({})
  const [low, setLow] = useState(false)
  const [form, setForm] = useState(null)
  const [stockOf, setStockOf] = useState(null)
  const [toDelete, setToDelete] = useState(null)
  const search = useDebounced(term)

  const params = { page, per_page: PER_PAGE, search: search || undefined, from: dates.from || undefined, to: dates.to || undefined, low: low ? 1 : undefined }
  for (const [k, v] of Object.entries({ ...filters, ...config.fixed })) if (v) params[`filter[${k}]`] = v
  const query = useClinicList(config.resource, params)
  const remove = useClinicMutation((uuid) => clinicApi.destroy(config.resource, uuid))

  const rows = query.data?.data ?? []
  const meta = query.data?.meta
  const mayManage = can(config.module, 'manage') && !config.readOnly
  const hidden = can('consultations') ? [] : config.fields.filter((f) => f.clinical).map((f) => f.name)
  const reset = (fn) => (value) => {
    fn(value)
    setPage(1)
  }

  const runDelete = () =>
    remove.mutate(toDelete.uuid, {
      onSuccess: () => {
        toast.success('Deleted')
        setToDelete(null)
      },
      onError: (e) => toast.error('Not deleted', Object.values(e.response?.data?.errors ?? {})[0]?.[0] ?? e.response?.data?.message ?? 'Please try again.'),
    })

  return (
    <div className="space-y-4">
      <ClinicPageHeader title={config.title} hint={config.hint}>
        {mayManage && !config.noCreate && (
          <Button leadingIcon={Plus} onClick={() => setForm({})}>New {config.singular}</Button>
        )}
      </ClinicPageHeader>

      <Card>
        <Card.Body className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <SearchBar value={term} onChange={reset(setTerm)} placeholder={config.search} className="sm:w-72" />
            {config.filters?.map((f) => (
              <FilterSelect key={f.key} filter={f} value={filters[f.key] ?? ''} onChange={(value) => reset(setFilters)({ ...filters, [f.key]: value })} />
            ))}
            {config.dates && (
              <div className="flex items-center gap-2">
                <Input type="date" aria-label="From" className="sm:w-40" value={dates.from ?? ''} onChange={(e) => reset(setDates)({ ...dates, from: e.target.value })} />
                <span className="text-sm text-gray-400">to</span>
                <Input type="date" aria-label="To" className="sm:w-40" value={dates.to ?? ''} onChange={(e) => reset(setDates)({ ...dates, to: e.target.value })} />
              </div>
            )}
            {config.lowToggle && <Checkbox label="Low stock only" checked={low} onChange={(e) => reset(setLow)(e.target.checked)} />}
          </div>

          {query.isError ? (
            <Alert variant="danger">{query.error.response?.data?.message ?? 'This list could not be loaded.'}</Alert>
          ) : query.isLoading ? (
            <SkeletonTable rows={8} columns={config.columns.length} />
          ) : rows.length === 0 ? (
            <EmptyState title={`No ${config.title.toLowerCase()} yet`} description={search || Object.values(filters).some(Boolean) ? 'Try another search or filter.' : undefined} />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <Table.Head>
                  <Table.Row>
                    {config.columns.map((c) => <Table.HeaderCell key={c.key}>{c.label}</Table.HeaderCell>)}
                    {(mayManage || isAdmin) && !config.readOnly && <Table.HeaderCell className="text-right">Actions</Table.HeaderCell>}
                  </Table.Row>
                </Table.Head>
                <Table.Body>
                  {rows.map((row) => (
                    <Table.Row key={row.uuid}>
                      {config.columns.map((c, i) => (
                        <Table.Cell key={c.key}>
                          {i === 0 && config.linkTo ? <Link to={config.linkTo(row)} className="hover:text-primary hover:underline"><Cell column={c} record={row} /></Link> : <Cell column={c} record={row} />}
                        </Table.Cell>
                      ))}
                      {(mayManage || isAdmin) && !config.readOnly && (
                        <Table.Cell>
                          <div className="flex justify-end gap-1">
                            {config.stock && <IconButton icon={Boxes} label="Stock" onClick={() => setStockOf(row)} />}
                            {mayManage && <IconButton icon={Pencil} label="Edit" onClick={() => setForm({ record: row })} />}
                            {isAdmin && <IconButton icon={Trash2} label="Delete" danger onClick={() => setToDelete(row)} />}
                          </div>
                        </Table.Cell>
                      )}
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table>
            </div>
          )}
          {meta && meta.last_page > 1 && <Pagination currentPage={meta.current_page} totalPages={meta.last_page} onPageChange={setPage} />}
        </Card.Body>
      </Card>

      <ClinicFormDrawer config={form?.record && config.resource === 'products' ? { ...config, fixed: { type: form.record.type } } : config} record={form?.record} isOpen={Boolean(form)} hidden={hidden} onClose={() => setForm(null)} />
      {stockOf && <StockDrawer product={rows.find((r) => r.uuid === stockOf.uuid) ?? stockOf} mayManage={mayManage} onClose={() => setStockOf(null)} />}
      <Modal
        isOpen={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        title={`Delete this ${config.singular}?`}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setToDelete(null)}>Keep it</Button>
            <Button variant="danger" isLoading={remove.isPending} onClick={runDelete}>Delete</Button>
          </div>
        }
      >
        <p className="text-sm text-gray-600">{toDelete?.name ?? toDelete?.patient?.name ?? toDelete?.title} will be removed. The audit log keeps a note of it.</p>
      </Modal>
    </div>
  )
}

export function IconButton({ icon: Icon, label, onClick, danger }) {
  return (
    <button type="button" title={label} aria-label={label} onClick={onClick} className={`rounded-md p-2 text-gray-500 ${danger ? 'hover:bg-red-50 hover:text-red-600' : 'hover:bg-primary-tint hover:text-primary'}`}>
      <Icon size={16} />
    </button>
  )
}

function StockDrawer({ product, mayManage, onClose }) {
  const toast = useToast()
  const blank = { type: 'restock', change: '', note: '', unit_cost: '' }
  const [values, setValues] = useState(blank)
  const [error, setError] = useState(null)
  const history = useClinicQuery('stock-history', () => clinicApi.stockHistory(product.uuid), { params: product.uuid })
  const save = useClinicMutation((v) => clinicApi.stock(product.uuid, v))

  const submit = (e) => {
    e.preventDefault()
    // A restock's purchase price is optional; it becomes the item's cost price.
    const unitCost = values.type === 'restock' && values.unit_cost !== '' ? Number(values.unit_cost) : null
    save.mutate({ type: values.type, change: Number(values.change), note: values.note, unit_cost: unitCost }, {
      onSuccess: () => {
        toast.success('Stock updated')
        setValues(blank)
        setError(null)
      },
      onError: (err) => setError(Object.values(err.response?.data?.errors ?? {})[0]?.[0] ?? 'Please try again.'),
    })
  }

  return (
    <Drawer isOpen onClose={onClose} title={`Stock — ${product.name}`}>
      <p className="text-sm text-gray-500">In stock now</p>
      <p className="font-display text-4xl font-semibold text-primary">{product.stock_quantity}</p>
      {mayManage && (
        <form onSubmit={submit} className="mt-5 space-y-3 rounded-xl border border-gray-200 p-4">
          <Select label="Change" value={values.type} onChange={(e) => setValues({ ...values, type: e.target.value })} options={[{ value: 'restock', label: 'Restock (add)' }, { value: 'adjustment', label: 'Adjustment (+ or −)' }]} />
          <Input label="Quantity" type="number" value={values.change} onChange={(e) => setValues({ ...values, change: e.target.value })} helperText={values.type === 'adjustment' ? 'Use a minus sign to take stock off.' : undefined} />
          {values.type === 'restock' && (
            <Input
              label="Purchase price for one (PKR)"
              type="number"
              min="0"
              step="0.01"
              value={values.unit_cost}
              onChange={(e) => setValues({ ...values, unit_cost: e.target.value })}
              helperText={`What one cost from the supplier. It becomes the cost price${product.cost_price != null ? ` (now ${formatCurrency(product.cost_price)})` : ''}, for the profit in Reports.`}
            />
          )}
          <Input label={values.type === 'adjustment' ? 'Reason *' : 'Note (e.g. supplier, invoice no.)'} value={values.note} onChange={(e) => setValues({ ...values, note: e.target.value })} />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <Button type="submit" className="w-full" isLoading={save.isPending} disabled={!Number(values.change)}>Update stock</Button>
        </form>
      )}
      <h3 className="mt-6 text-sm font-semibold text-gray-900">History</h3>
      <ul className="mt-2 divide-y divide-gray-100">
        {(history.data ?? []).map((m, i) => (
          <li key={i} className="flex items-center justify-between gap-3 py-2.5 text-sm">
            <span>
              <span className="font-medium text-gray-900">{words(m.type)}</span>
              <span className="block text-xs text-gray-500">
                {[m.note, m.unit_cost != null && `${formatCurrency(m.unit_cost)} each`, m.user, formatDateTime(m.created_at)].filter(Boolean).join(' · ')}
              </span>
            </span>
            <span className={m.change < 0 ? 'font-semibold text-red-600' : 'font-semibold text-green-700'}>{m.change > 0 ? `+${m.change}` : m.change}</span>
          </li>
        ))}
        {history.data?.length === 0 && <li className="py-3 text-sm text-gray-500">No stock changes yet.</li>}
      </ul>
    </Drawer>
  )
}
