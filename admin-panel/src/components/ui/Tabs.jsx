/**
 * Pill-style tab switcher — same visual pattern already used for the
 * Active/Trashed toggle on list pages, generalized for N tabs. Purely a
 * controlled switcher (no routing): the caller owns `active` state and
 * renders whichever tab's content itself.
 * @param {{value: string, label: string}[]} tabs
 * @param {string} active
 * @param {(value: string) => void} onChange
 */
export function Tabs({ tabs, active, onChange }) {
  return (
    <div className="flex w-fit rounded-lg border border-gray-200 bg-white p-1 text-sm">
      {tabs.map((tab) => (
        <button
          key={tab.value}
          type="button"
          onClick={() => onChange(tab.value)}
          className={`rounded-md px-3 py-1.5 font-medium transition-colors ${
            active === tab.value ? 'bg-primary text-white' : 'text-gray-600 hover:bg-gray-100'
          }`}
        >
          {tab.label}
        </button>
      ))}
    </div>
  )
}
