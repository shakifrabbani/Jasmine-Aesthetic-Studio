import { Badge } from '@/components/ui'
import { STATUS_VARIANT } from '@/constants/clinic'
import { words } from '@/utils/words'
import { formatCurrencyPrecise, formatDate, formatDateTime } from '@/utils/format'
import { priceLabel } from '@/utils/pricing'

export function StatusBadge({ status }) {
  return <Badge variant={STATUS_VARIANT[status] ?? 'default'}>{words(status)}</Badge>
}

/** One list cell, by the column's `as`. */
export function Cell({ column, record }) {
  const value = record[column.key]
  switch (column.as) {
    case 'youtube-short':
      return (
        <a href={record.youtube_url} target="_blank" rel="noopener noreferrer" className="flex max-w-xl items-center gap-3 hover:text-primary">
          <img src={record.thumbnail_url} alt="" loading="lazy" className="h-20 w-14 shrink-0 rounded-md bg-gray-100 object-cover" />
          <span><span className="line-clamp-2 font-medium">{value}</span><span className="mt-1 block text-xs text-gray-500">Watch on YouTube ↗</span></span>
        </a>
      )
    case 'pricing':
      return (
        <span className="block">
          <span className="tabular-nums whitespace-nowrap">{priceLabel(record)}</span>
          {record.price_type === 'options' && <span className="block text-xs text-gray-500">{record.price_options.map((o) => `${o.name}: ${formatCurrencyPrecise(o.price)}`).join(' · ')}</span>}
          {record.price_note && record.price_type !== 'on_request' && <span className="block text-xs text-gray-500">{record.price_note}</span>}
          {record.price_to_confirm && <Badge variant="warning" className="mt-1">Confirm price</Badge>}
        </span>
      )
    case 'money':
      return <span className="tabular-nums">{formatCurrencyPrecise(value)}</span>
    case 'date':
      return formatDate(value)
    case 'datetime':
      return <span className="whitespace-nowrap">{formatDateTime(value)}</span>
    case 'status':
      return <StatusBadge status={value} />
    case 'words':
      return words(value)
    case 'bool':
      return value ? <Badge variant="success">Yes</Badge> : <Badge>No</Badge>
    case 'score':
      return value === null || value === undefined ? '—' : `${value}/10`
    case 'left':
      return `${value} of ${record.sessions_total}`
    case 'due':
      return record.is_overdue ? <Badge variant="danger">{formatDate(value)} · overdue</Badge> : formatDate(value)
    case 'expiry':
      // Within 30 days of expiry: sell it first, or return it to the supplier.
      return record.is_expired ? (
        <Badge variant="danger">Expired {formatDate(value)}</Badge>
      ) : record.expires_soon ? (
        <Badge variant="warning">Expires {formatDate(value)}</Badge>
      ) : (
        formatDate(value)
      )
    case 'medicines':
      // What the doctor prescribed, and how much of it the counter has given.
      return value?.length ? (
        <span className="block space-y-0.5 text-xs">
          {value.map((m) => (
            <span key={m.uuid} className="block">
              <span className="font-medium text-gray-900">{m.name}</span> ×{m.quantity}
              {m.product && <span className={m.dispensed_quantity >= m.quantity ? 'text-green-700' : 'text-amber-700'}> · {m.dispensed_quantity >= m.quantity ? 'given' : `${m.dispensed_quantity} given`}</span>}
            </span>
          ))}
        </span>
      ) : (
        '—'
      )
    case 'stock':
      // In base units; what has expired is shown apart (it can't be sold).
      return (
        <span className="flex flex-col items-start gap-1">
          <Badge variant={value === 0 || record.sellable_quantity === 0 ? 'danger' : record.is_low ? 'warning' : 'success'}>
            {value === 0 ? 'Out of stock' : `${record.sellable_quantity ?? value} ${record.base_unit ?? ''}${(record.sellable_quantity ?? value) === 1 ? '' : 's'} in stock`}
          </Badge>
          {record.expired_quantity > 0 && <span className="text-xs text-red-600">{record.expired_quantity} expired</span>}
        </span>
      )
    case 'medicine':
      return (
        <span>
          <span className="block font-medium text-gray-900">
            {value}
            {record.strength && <span className="font-normal text-gray-500"> {record.strength}</span>}
          </span>
          {(record.generic_name || record.sku) && <span className="block text-xs text-gray-500">{[record.generic_name, record.sku].filter(Boolean).join(' · ')}</span>}
          {record.needs_packaging_review && <Badge variant="warning">Set up its packs</Badge>}
        </span>
      )
    case 'unitprice':
      return value == null ? '—' : `${formatCurrencyPrecise(value)} / ${record.base_unit ?? 'unit'}`
    case 'packs':
      return value?.length ? (
        <span className="block space-y-0.5 text-xs text-gray-700">
          {value.map((u) => (
            <span key={u.uuid} className="block">
              {u.name} of {u.base_quantity}
              {u.price != null ? ` · ${formatCurrencyPrecise(u.price)}` : ' · bought only'}
            </span>
          ))}
        </span>
      ) : (
        <span className="text-xs text-gray-400">By the {record.base_unit ?? 'unit'}</span>
      )
    case 'ref':
      return value ? (
        <span>
          <span className="block font-medium text-gray-900">{value.name}</span>
          {column.sub && value[column.sub] && <span className="block text-xs text-gray-500">{value[column.sub]}</span>}
        </span>
      ) : (
        '—'
      )
    default:
      return (
        <span className="flex items-center gap-3">
          {column.image && (
            <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-primary-tint text-sm font-semibold text-primary">
              {record[column.image] ? <img src={record[column.image]} alt="" className="h-full w-full object-cover" /> : String(value ?? '?')[0]}
            </span>
          )}
          <span className="min-w-0">
            <span className={column.sub ? 'block font-medium text-gray-900' : 'line-clamp-2 max-w-xs'}>{value || '—'}</span>
            {column.sub && record[column.sub] && <span className="block text-xs text-gray-500">{record[column.sub]}</span>}
          </span>
        </span>
      )
  }
}
