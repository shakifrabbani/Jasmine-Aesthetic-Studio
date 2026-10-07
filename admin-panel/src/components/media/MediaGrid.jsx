import { Check, Eye, Pencil, Trash2, RotateCcw, Copy } from 'lucide-react'
import { cn } from '@/utils/cn'

/**
 * Shared between the standalone Media Library page and MediaPicker's
 * "choose existing" tab — same tiles, different action set depending on
 * which handlers are passed in.
 */
export function MediaGrid({
  items,
  selectable = false,
  selectedUuid,
  onSelect,
  onPreview,
  onRename,
  onDelete,
  onRestore,
  onCopyUrl,
  isTrashed = false,
}) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {items.map((item) => {
        const isSelected = selectable && selectedUuid === item.uuid

        return (
          <div
            key={item.uuid}
            className={cn(
              'group relative overflow-hidden rounded-lg bg-gray-100 ring-2 ring-offset-1 transition-shadow',
              isSelected ? 'ring-primary' : 'ring-transparent',
              selectable && 'cursor-pointer',
            )}
            onClick={selectable ? () => onSelect?.(item) : undefined}
          >
            <div className="aspect-square">
              <img src={item.url} alt={item.name} className="h-full w-full object-cover" />
            </div>

            {isSelected && (
              <span className="absolute right-1.5 top-1.5 rounded-full bg-primary p-1 text-white shadow-sm">
                <Check size={12} />
              </span>
            )}

            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-2 pb-1.5 pt-4">
              <p className="truncate text-xs font-medium text-white">{item.name}</p>
              <p className="truncate text-[10px] text-white/70">
                {item.width && item.height ? `${item.width}×${item.height} · ` : ''}
                {item.size_human}
              </p>
            </div>

            {!selectable && (
              <div className="absolute inset-0 flex items-center justify-center gap-1.5 bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
                {isTrashed ? (
                  <button
                    type="button"
                    onClick={() => onRestore?.(item)}
                    className="rounded-md bg-white/90 p-2 text-gray-700 hover:bg-white"
                    aria-label={`Restore ${item.name}`}
                  >
                    <RotateCcw size={15} />
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => onPreview?.(item)}
                      className="rounded-md bg-white/90 p-2 text-gray-700 hover:bg-white"
                      aria-label={`Preview ${item.name}`}
                    >
                      <Eye size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onCopyUrl?.(item)}
                      className="rounded-md bg-white/90 p-2 text-gray-700 hover:bg-white"
                      aria-label={`Copy URL for ${item.name}`}
                    >
                      <Copy size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRename?.(item)}
                      className="rounded-md bg-white/90 p-2 text-gray-700 hover:bg-white"
                      aria-label={`Rename ${item.name}`}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete?.(item)}
                      className="rounded-md bg-white/90 p-2 text-red-600 hover:bg-white"
                      aria-label={`Delete ${item.name}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
