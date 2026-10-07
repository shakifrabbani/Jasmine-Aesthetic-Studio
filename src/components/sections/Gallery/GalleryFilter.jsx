import { cn } from '@/utils/cn'

/**
 * Category filter tabs. Generic pill-button row — pass any category list.
 * @param {{value:string, label:string}[]} categories
 * @param {string} active
 * @param {(value:string) => void} onChange
 */
export function GalleryFilter({ categories, active, onChange }) {
  return (
    <div className="flex flex-wrap justify-center gap-3">
      {categories.map((category) => (
        <button
          key={category.value}
          type="button"
          onClick={() => onChange(category.value)}
          aria-pressed={active === category.value}
          className={cn(
            'rounded-full border px-5 py-2 text-sm font-medium transition-colors',
            active === category.value
              ? 'border-primary bg-primary text-white'
              : 'hover:border-primary hover:text-primary border-neutral-200 text-neutral-600',
          )}
        >
          {category.label}
        </button>
      ))}
    </div>
  )
}
