import { Plus, X } from 'lucide-react'
import { useTabs } from '../../providers/TabsContext'
import { isEmptyCart, tabLabel } from '../../lib/tabs'

/**
 * The billing tabs across the top of the bill: one per client being served.
 * New tabs open up to the allowance the admin set for this login. Closing a
 * tab that holds a bill asks first; nothing else ever discards one.
 */
export function BillTabs() {
  const { tabs, activeId, limit, canAdd, overLimit, add, select, close } = useTabs()

  const closeTab = (tab) => {
    if (!isEmptyCart(tab.cart) && !window.confirm(`Discard the bill on "${tabLabel(tab)}"? It hasn't been charged.`)) return
    close(tab.id)
  }

  return (
    <div className="border-b border-neutral-100 px-3 pt-3">
      <div className="scrollbar-hide flex items-end gap-1 overflow-x-auto" role="tablist" aria-label="Open bills">
        {tabs.map((tab) => {
          const isActive = tab.id === activeId
          const items = tab.cart.lines?.length ?? 0
          return (
            <div
              key={tab.id}
              className={`group flex shrink-0 items-center rounded-t-xl border border-b-0 text-sm ${isActive ? 'border-neutral-200 bg-white font-semibold text-neutral-900' : 'border-transparent bg-neutral-100 text-neutral-500 hover:text-neutral-800'}`}
            >
              <button type="button" role="tab" aria-selected={isActive} onClick={() => select(tab.id)} className="flex max-w-[150px] items-center gap-1.5 py-2 pl-3 pr-1">
                <span className="truncate">{tabLabel(tab)}</span>
                {items > 0 && <span className={`rounded-full px-1.5 text-[11px] font-bold ${isActive ? 'bg-primary text-white' : 'bg-neutral-200 text-neutral-600'}`}>{items}</span>}
              </button>
              {tabs.length > 1 && (
                <button type="button" onClick={() => closeTab(tab)} className="mr-1 rounded p-1 text-neutral-400 hover:bg-neutral-200 hover:text-error" aria-label={`Close ${tabLabel(tab)}`}>
                  <X size={12} />
                </button>
              )}
            </div>
          )
        })}
        <button
          type="button"
          onClick={add}
          disabled={!canAdd}
          title={canAdd ? 'New bill' : `This login can hold ${limit} bill${limit === 1 ? '' : 's'} at once`}
          className="mb-1 ml-1 flex shrink-0 items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-primary-text hover:bg-primary-tint disabled:cursor-not-allowed disabled:text-neutral-300 disabled:hover:bg-transparent"
          aria-label="New bill"
        >
          <Plus size={14} /> New
        </button>
        <span className="mb-2 ml-auto shrink-0 pl-2 text-[11px] text-neutral-400">
          {tabs.length}/{limit}
        </span>
      </div>
      {overLimit && (
        <p className="mb-2 rounded-lg bg-warning-tint px-3 py-1.5 text-[11px] text-warning">
          Your admin lowered this login to {limit} bill{limit === 1 ? '' : 's'} at once. The open bills are kept — charge or clear them; no new tab opens until then.
        </p>
      )}
    </div>
  )
}
