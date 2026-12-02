import { useEffect, useMemo, useRef, useState } from 'react'
import { Eye, DollarSign, CalendarDays, CalendarRange, Wallet, AlertCircle, ImagePlus, X } from 'lucide-react'
import { StatCard } from '@/components/dashboard/StatCard'
import { Card, Table, Badge, Select, SearchBar, Pagination, SkeletonTable, EmptyState, Button } from '@/components/ui'
import { InvoiceFormDrawer } from '@/components/invoices/InvoiceFormDrawer'
import { InvoiceDetailsDrawer } from '@/components/invoices/InvoiceDetailsDrawer'
import { useInvoicesList } from '@/hooks/useInvoices'
import { useKioskStats } from '@/hooks/useKiosk'
import { useWebsiteSettings, useUpdateWebsiteSettings } from '@/hooks/useWebsiteSettings'
import { useToast } from '@/hooks/useToast'
import { formatCurrency, formatCurrencyPrecise, formatDateTime } from '@/utils/format'
import { useBranchFocus } from '@/hooks/useBranches'
import { useRole } from '@/hooks/useRole'
import { BranchBadge } from '@/components/branches/BranchBadge'

const PER_PAGE = 10
const STATUS_VARIANT = { unpaid: 'warning', partially_paid: 'info', paid: 'success', refunded: 'default', cancelled: 'default' }
const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'unpaid', label: 'Unpaid' },
  { value: 'partially_paid', label: 'Partially Paid' },
  { value: 'paid', label: 'Paid' },
]

/**
 * The POS lock-screen media — the photo/video every branch's till shows while
 * locked/idle (it doubles as a customer-facing display). Backed by the same
 * website_settings row as Website Settings (kiosk_media_path/type columns),
 * so one upload updates every branch.
 */
function HomeScreenCard() {
  const { data: settings, isLoading } = useWebsiteSettings()
  const updateSettings = useUpdateWebsiteSettings()
  const toast = useToast()

  const [mediaFile, setMediaFile] = useState(null)
  const [mediaPreview, setMediaPreview] = useState(null)
  const [mediaPreviewType, setMediaPreviewType] = useState(null)
  const [removeExisting, setRemoveExisting] = useState(false)
  const inputRef = useRef(null)

  useEffect(() => {
    if (!settings) return
    setMediaFile(null)
    setMediaPreview(settings.kiosk_media_url ?? null)
    setMediaPreviewType(settings.kiosk_media_type ?? null)
    setRemoveExisting(false)
  }, [settings])

  const pickMedia = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setMediaFile(file)
    setMediaPreview(URL.createObjectURL(file))
    setMediaPreviewType(file.type.startsWith('video/') ? 'video' : 'image')
    setRemoveExisting(false)
  }

  const removeMedia = () => {
    setMediaFile(null)
    setMediaPreview(null)
    setMediaPreviewType(null)
    setRemoveExisting(true)
    if (inputRef.current) inputRef.current.value = ''
  }

  const save = () => {
    const payload = {}
    if (mediaFile) payload.kiosk_media = mediaFile
    else if (removeExisting) payload.clear_kiosk_media = true

    updateSettings.mutate(payload, {
      onSuccess: () => toast.success('Lock screen updated', 'Every branch POS will show it from its next idle period.'),
      onError: () => toast.error('Update failed', 'Please try again.'),
    })
  }

  if (isLoading) {
    return (
      <Card>
        <Card.Body className="space-y-4">
          <div className="h-32 w-full animate-pulse rounded-lg bg-gray-100" />
        </Card.Body>
      </Card>
    )
  }

  return (
    <Card>
      <Card.Body className="space-y-4">
        <h2 className="text-base font-semibold text-gray-900">POS Lock Screen</h2>
        <p className="text-xs text-gray-500">
          The photo or video every branch&apos;s POS shows as its screensaver when the till is idle (15 minutes by default, set per till)
          — e.g. your current promotion. Applies to all branches. Leave empty for the built-in screensaver: logo, clock and the
          branch&apos;s deals.
        </p>

        {/* Side by side from a tablet up; stacked on a phone, where both do not fit in one row. */}
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <div className="flex h-32 w-full max-w-56 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed border-gray-300 bg-gray-50">
            {mediaPreview ? (
              mediaPreviewType === 'video' ? (
                <video src={mediaPreview} className="h-full w-full object-cover" muted loop autoPlay />
              ) : (
                <img src={mediaPreview} alt="" className="h-full w-full object-cover" />
              )
            ) : (
              <ImagePlus size={24} className="text-gray-300" />
            )}
          </div>
          <div className="flex min-w-0 flex-col gap-1.5">
            <input
              ref={inputRef}
              type="file"
              accept="image/*,video/mp4"
              onChange={pickMedia}
              className="text-xs text-gray-500 file:mr-2 file:rounded-md file:border-0 file:bg-gray-100 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-gray-700 hover:file:bg-gray-200"
            />
            {mediaPreview && (
              <button type="button" onClick={removeMedia} className="flex w-fit items-center gap-1 text-xs text-red-600 hover:underline">
                <X size={12} /> Remove
              </button>
            )}
            <p className="text-xs text-gray-400">Image or MP4 video, up to 50MB.</p>
          </div>
        </div>

        <div className="flex justify-end">
          <Button onClick={save} isLoading={updateSettings.isPending}>
            Save changes
          </Button>
        </div>
      </Card.Body>
    </Card>
  )
}

/**
 * Every branch till's sales in one place (or one branch's, via the branch
 * switcher). Every invoice below has source='kiosk' (PosService::checkout())
 * and is paid in full the instant it's created — the till collects at the
 * counter before printing. Reuses the main Invoices page's
 * InvoiceDetailsDrawer for line items and, on the rare bill that isn't fully
 * paid, recording the rest.
 */
export function KioskPage() {
  const { isSuperAdmin } = useRole()
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [detailsUuid, setDetailsUuid] = useState(null)
  const [formTarget, setFormTarget] = useState(null)
  const { showBranchColumn, selectedBranch } = useBranchFocus()

  useEffect(() => {
    const id = setTimeout(() => setSearch(searchInput), 400)
    return () => clearTimeout(id)
  }, [searchInput])

  useEffect(() => setPage(1), [search, statusFilter])

  // Live view of the till — a checkout on the kiosk should show up here
  // without anyone hitting refresh, so both queries poll in the background
  // while this page is open. 20s (not 5s) deliberately — this page tends to
  // get left open all day on a front-desk monitor, and at 5s two polling
  // queries alone add ~1440 requests/hour, enough on their own to trip
  // Hostinger's per-account max_connections_per_hour cap (see
  // hostinger-deployment memory). 20s is still near-real-time for a POS
  // till but cuts that to ~360/hour.
  const stats = useKioskStats({ refetchInterval: 20000 })

  const params = useMemo(
    () => ({
      page,
      per_page: PER_PAGE,
      search: search || undefined,
      'filter[source]': 'kiosk',
      'filter[payment_status]': statusFilter || undefined,
    }),
    [page, search, statusFilter],
  )

  const query = useInvoicesList(params, { refetchInterval: 20000 })
  const invoices = query.data?.data ?? []
  const meta = query.data?.meta

  const cards = [
    { label: "Today's Sales", value: formatCurrency(stats.data?.today_sales), icon: DollarSign, tone: 'primary' },
    { label: 'This Week', value: formatCurrency(stats.data?.week_sales), icon: CalendarDays, tone: 'rose' },
    { label: 'This Month', value: formatCurrency(stats.data?.month_sales), icon: CalendarRange, tone: 'rose' },
    { label: 'Collected', value: formatCurrency(stats.data?.collected), icon: Wallet, tone: 'green' },
    { label: 'Outstanding', value: formatCurrency(stats.data?.outstanding), hint: stats.data ? `${stats.data.unpaid_count} unpaid bill${stats.data.unpaid_count === 1 ? '' : 's'}` : undefined, icon: AlertCircle, tone: 'amber' },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">POS Sales</h1>
        <p className="mt-1 text-sm text-gray-500">
          {selectedBranch
            ? `Bills rung up on the ${selectedBranch.name} POS — refreshes every 20 seconds.`
            : 'Bills rung up on every branch POS — refreshes every 20 seconds. Pick a branch in the top bar to see just one.'}
        </p>
      </div>

      {/* One lock screen for every branch's till — the owner's setting. */}
      {isSuperAdmin && <HomeScreenCard />}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {cards.map((card, i) => (
          <StatCard key={card.label} {...card} isLoading={stats.isLoading} index={i} />
        ))}
      </div>

      <Card>
        <Card.Body className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <SearchBar value={searchInput} onChange={setSearchInput} placeholder="Search invoice #…" className="sm:max-w-xs" />
            <Select options={STATUS_FILTER_OPTIONS} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="sm:max-w-[10rem]" />
          </div>

          {query.isLoading ? (
            <SkeletonTable rows={PER_PAGE} columns={6} />
          ) : invoices.length === 0 ? (
            <EmptyState title="No POS sales yet" description="Bills printed from a branch's POS desktop app will show up here." />
          ) : (
            <Table>
              <Table.Head>
                <Table.Row>
                  <Table.HeaderCell>Invoice #</Table.HeaderCell>
                  {showBranchColumn && <Table.HeaderCell>Branch</Table.HeaderCell>}
                  <Table.HeaderCell>Customer</Table.HeaderCell>
                  <Table.HeaderCell>Date &amp; Time</Table.HeaderCell>
                  <Table.HeaderCell>Total</Table.HeaderCell>
                  <Table.HeaderCell>Status</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Actions</Table.HeaderCell>
                </Table.Row>
              </Table.Head>
              <Table.Body>
                {invoices.map((invoice) => (
                  <Table.Row key={invoice.uuid}>
                    <Table.Cell>
                      <div className="font-medium text-gray-900">{invoice.invoice_number}</div>
                    </Table.Cell>
                    {showBranchColumn && <Table.Cell><BranchBadge branch={invoice.branch} /></Table.Cell>}
                    <Table.Cell>{invoice.customer?.name ?? '—'}</Table.Cell>
                    <Table.Cell>{formatDateTime(invoice.created_at)}</Table.Cell>
                    <Table.Cell>{formatCurrencyPrecise(invoice.total)}</Table.Cell>
                    <Table.Cell>
                      <Badge variant={STATUS_VARIANT[invoice.payment_status]}>{invoice.payment_status_label}</Badge>
                    </Table.Cell>
                    <Table.Cell>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => setDetailsUuid(invoice.uuid)}
                          className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                          aria-label={`View ${invoice.invoice_number}`}
                        >
                          <Eye size={16} />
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

      <InvoiceDetailsDrawer
        isOpen={Boolean(detailsUuid)}
        onClose={() => setDetailsUuid(null)}
        invoiceUuid={detailsUuid}
        onEdit={(invoice) => {
          setDetailsUuid(null)
          setFormTarget({ invoice })
        }}
      />
      <InvoiceFormDrawer isOpen={Boolean(formTarget)} onClose={() => setFormTarget(null)} invoice={formTarget?.invoice} />
    </div>
  )
}
