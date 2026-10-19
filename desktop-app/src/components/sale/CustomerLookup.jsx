import { useEffect, useState } from 'react'
import { Phone, UserCheck, UserRound } from 'lucide-react'
import { posApi } from '../../api/posApi'
import { normalizePhone } from '../../lib/sale'
import { TextField } from '../ui/Field'

/**
 * Phone first: as the number is typed, an existing client is looked up
 * (customers are shared by every branch, so a regular from another branch
 * is recognised too) and one tap fills in their name. Both fields are
 * required — every bill is saved to a client in the admin's Customers.
 * A number is matched however it's written ("0300-1234567" is
 * "+92 300 1234567"), and a returning client's saved name is the one the
 * bill goes under.
 */
export function CustomerLookup({ customer, onChange, errors = {} }) {
  const [matches, setMatches] = useState([])
  const key = normalizePhone(customer.phone)

  useEffect(() => {
    if (key.length < 5) {
      setMatches([])
      return
    }
    let cancelled = false
    const id = setTimeout(() => {
      // Searched by the digits as typed (and the local form), so "0300 123" finds "03001234567".
      posApi
        .findCustomers(key)
        .then((rows) => !cancelled && setMatches(rows ?? []))
        .catch(() => !cancelled && setMatches([]))
    }, 350)
    return () => {
      cancelled = true
      clearTimeout(id)
    }
  }, [key])

  const exact = matches.find((row) => normalizePhone(row.phone) === key)
  const suggestions = exact ? [] : matches.slice(0, 3)

  // A returning client's name goes on the bill unless one has been typed.
  useEffect(() => {
    if (exact && !customer.name.trim()) onChange({ ...customer, name: exact.name })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exact?.uuid])

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <TextField
          label="Client phone *"
          type="tel"
          icon={Phone}
          placeholder="03xx xxxxxxx"
          value={customer.phone}
          onChange={(e) => onChange({ ...customer, phone: e.target.value })}
          error={errors.phone}
          required
          autoComplete="off"
        />
        <TextField
          label="Client name *"
          icon={UserRound}
          placeholder="Full name"
          value={customer.name}
          onChange={(e) => onChange({ ...customer, name: e.target.value })}
          error={errors.name}
          required
          autoComplete="off"
        />
      </div>

      {exact && (
        <button
          type="button"
          onClick={() => onChange({ ...customer, name: exact.name, phone: exact.phone })}
          className="flex w-full items-center gap-2.5 rounded-xl bg-success-tint px-3.5 py-2.5 text-left text-sm text-success"
        >
          <UserCheck size={17} className="shrink-0" />
          <span className="flex-1">
            Returning client: <strong>{exact.name}</strong>
            {exact.reward_points ? ` · ${exact.reward_points} reward points` : ''}
            {customer.name.trim() && customer.name.trim() !== exact.name && <span className="block text-xs">The bill is saved under this client.</span>}
          </span>
          {customer.name !== exact.name && <span className="text-xs font-semibold underline">Use</span>}
        </button>
      )}

      {suggestions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {suggestions.map((row) => (
            <button
              key={row.uuid}
              type="button"
              onClick={() => onChange({ ...customer, name: row.name, phone: row.phone })}
              className="rounded-full bg-neutral-100 px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-primary-tint hover:text-primary-text"
            >
              {row.name} · {row.phone}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
