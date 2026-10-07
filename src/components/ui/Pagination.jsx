import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/utils/cn'

function getPageList(current, total) {
  const delta = 1
  const middle = []

  for (let i = Math.max(2, current - delta); i <= Math.min(total - 1, current + delta); i++) {
    middle.push(i)
  }

  const pages = [1]
  if (middle[0] > 2) pages.push('ellipsis-start')
  pages.push(...middle)
  if (middle[middle.length - 1] < total - 1) pages.push('ellipsis-end')
  if (total > 1) pages.push(total)

  return pages
}

/**
 * @param {number} page current page, 1-indexed
 * @param {number} totalPages
 * @param {(page: number) => void} onChange
 */
export function Pagination({ page, totalPages, onChange, className }) {
  if (totalPages <= 1) return null

  const pages = getPageList(page, totalPages)

  return (
    <nav
      aria-label="Pagination"
      className={cn('flex items-center justify-center gap-1', className)}
    >
      <button
        type="button"
        onClick={() => onChange(page - 1)}
        disabled={page === 1}
        aria-label="Previous page"
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-neutral-600 transition-colors hover:bg-neutral-100 disabled:opacity-40 disabled:hover:bg-transparent"
      >
        <ChevronLeft size={16} />
      </button>

      {pages.map((item) =>
        typeof item === 'number' ? (
          <button
            key={item}
            type="button"
            onClick={() => onChange(item)}
            aria-current={item === page ? 'page' : undefined}
            className={cn(
              'inline-flex h-9 w-9 items-center justify-center rounded-lg text-sm transition-colors',
              item === page ? 'bg-primary text-white' : 'text-neutral-600 hover:bg-neutral-100',
            )}
          >
            {item}
          </button>
        ) : (
          <span key={item} className="px-1 text-neutral-400">
            &hellip;
          </span>
        ),
      )}

      <button
        type="button"
        onClick={() => onChange(page + 1)}
        disabled={page === totalPages}
        aria-label="Next page"
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-neutral-600 transition-colors hover:bg-neutral-100 disabled:opacity-40 disabled:hover:bg-transparent"
      >
        <ChevronRight size={16} />
      </button>
    </nav>
  )
}
