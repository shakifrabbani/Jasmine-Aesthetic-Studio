import { useState } from 'react'
import { Store } from 'lucide-react'
import { apiErrorMessage } from '../../api/client'
import { useRegister } from '../../providers/RegisterContext'
import { useSync } from '../../providers/SyncContext'
import { amountProblem } from '../../lib/register'
import { Button } from '../ui/Button'
import { TextArea, TextField } from '../ui/Field'

/**
 * Day Open: the cash in the drawer before the first client. Every sale,
 * bill payment and cash movement after it belongs to this counter session
 * until Counter Close. Works offline (it syncs like a sale).
 */
export function DayOpenForm({ onOpened }) {
  const { counter, openCounter, notice } = useRegister()
  const { connection } = useSync()
  const [cash, setCash] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    const problem = amountProblem(cash, { allowZero: true })
    if (problem) return setError(problem)
    setBusy(true)
    setError(null)
    try {
      await openCounter({ openingCash: Number(cash), note: note.trim() })
      onOpened?.()
    } catch (err) {
      setError(apiErrorMessage(err, 'The counter could not be opened.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary-tint text-primary">
          <Store size={20} />
        </span>
        <div>
          <p className="font-display text-xl font-semibold">Day Open{counter?.name ? ` — ${counter.name}` : ''}</p>
          <p className="text-sm text-neutral-500">Count the cash in the drawer before the first client.</p>
        </div>
      </div>
      {notice && <p className="rounded-xl bg-warning-tint px-3 py-2 text-sm text-warning">{notice}</p>}
      <TextField label="Opening cash *" type="number" min="0" inputMode="decimal" value={cash} onChange={(e) => setCash(e.target.value)} error={error && amountProblem(cash, { allowZero: true }) ? error : null} />
      <TextArea label="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. float from the safe" maxLength={500} />
      {connection === 'offline' && <p className="text-xs text-neutral-500">Offline: the counter opens on this till now and on the server when it syncs.</p>}
      {error && !amountProblem(cash, { allowZero: true }) && <p className="rounded-xl bg-error-tint px-3 py-2 text-sm text-error">{error}</p>}
      <Button type="submit" size="lg" className="w-full" isLoading={busy}>
        Open the counter
      </Button>
    </form>
  )
}
