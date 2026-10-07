import { Search, X } from 'lucide-react'

/**
 * Free-text filter for the combined Services & Price Guide page
 * (src/pages/Services.jsx) — matches against each service's name and
 * description within the currently selected Ladies/Gents menu.
 * @param {string} value
 * @param {(value: string) => void} onChange
 * @param {string} placeholder
 */
export function ServicesSearchBar({ value, onChange, placeholder }) {
  return (
    <div className="flex w-full items-center gap-3 rounded-full border border-neutral-200 bg-white px-5 py-3.5">
      <Search size={18} className="shrink-0 text-neutral-400" />
      <input
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="w-full bg-transparent text-sm text-black outline-none placeholder:text-neutral-400"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="shrink-0 text-neutral-400 hover:text-black"
        >
          <X size={16} />
        </button>
      )}
    </div>
  )
}
