/**
 * The tabs above the menu (Studio: Services · Products; Skin Clinic:
 * Treatments · Packages · Products · Pharmacy · Consultation): pills with an
 * icon, and how many of that tab's items are already on the bill.
 */
export function MenuTabs({ tabs, active, onChange }) {
  // Wraps rather than scrolls: a tab half off the screen looks broken.
  return (
    <div className="mb-4 flex shrink-0 flex-wrap gap-2" role="tablist" aria-label="Menu">
      {tabs.map((tab) => (
        <MenuTab key={tab.value} active={active === tab.value} onClick={() => onChange(tab.value)} icon={tab.icon} label={tab.label} count={tab.count} />
      ))}
    </div>
  )
}

/** One of the menu's tabs; `count` is how many of its items are already on the bill. */
export function MenuTab({ active, onClick, icon: Icon, label, count = 0 }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-5 py-2.5 max-[1199px]:px-4 text-sm font-semibold transition-colors ${
        active ? 'bg-primary text-white shadow-md shadow-primary/25' : 'bg-white text-neutral-600 hover:bg-primary-tint hover:text-primary-text'
      }`}
    >
      {Icon && <Icon size={16} />}
      {label}
      {count > 0 && <span className={`rounded-full px-1.5 text-xs font-bold ${active ? 'bg-white text-primary-text' : 'bg-primary text-white'}`}>{count}</span>}
    </button>
  )
}
