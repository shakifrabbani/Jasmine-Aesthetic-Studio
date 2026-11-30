import { useEffect, useState } from 'react'
import { Search, UserPlus, UserRound, X } from 'lucide-react'
import { clinicApi } from '../../api/clinicApi'
import { apiErrorMessage } from '../../api/client'
import { formatPhone } from '../../lib/format'
import { Button } from '../ui/Button'
import { SelectField, TextField } from '../ui/Field'

/**
 * The patient on a clinic bill: found by name, phone or file number, or added
 * on the spot (name and phone; the rest of their file is the clinic's, in the
 * admin panel). A walk-in buying a product needs no patient.
 */
export function PatientPicker({ patient, onChange }) {
  const [term, setTerm] = useState('')
  const [found, setFound] = useState(null) // { search, rows } — shown only for what is typed now
  const [adding, setAdding] = useState(false)

  useEffect(() => {
    const search = term.trim()
    if (search.length < 2) return undefined
    let cancelled = false
    const id = setTimeout(() => {
      clinicApi
        .findPatients(search)
        .then((rows) => !cancelled && setFound({ search, rows: rows ?? [] }))
        .catch(() => !cancelled && setFound({ search, rows: [], failed: true }))
    }, 300)
    return () => {
      cancelled = true
      clearTimeout(id)
    }
  }, [term])

  const current = found?.search === term.trim() && term.trim().length >= 2 ? found : null
  const results = current?.rows ?? []

  if (patient) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-primary/30 bg-primary-tint px-3.5 py-2.5">
        <UserRound size={18} className="shrink-0 text-primary" />
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate font-semibold text-neutral-900">{patient.name}</p>
          <p className="truncate text-xs text-neutral-500">{[patient.mrn, formatPhone(patient.phone)].filter(Boolean).join(' · ')}</p>
        </div>
        <button type="button" onClick={() => onChange(null)} className="rounded-lg p-1.5 text-neutral-500 hover:bg-white" aria-label="Choose another patient">
          <X size={16} />
        </button>
      </div>
    )
  }

  if (adding) {
    return (
      <NewPatientForm
        initial={term}
        onCancel={() => setAdding(false)}
        onSaved={(saved) => {
          setAdding(false)
          setTerm('')
          onChange(saved)
        }}
      />
    )
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <TextField className="flex-1" icon={Search} placeholder="Patient: name, phone or file no." value={term} onChange={(e) => setTerm(e.target.value)} autoComplete="off" aria-label="Find a patient" />
        <Button variant="soft" icon={UserPlus} onClick={() => setAdding(true)} title="Add a new patient">
          New
        </Button>
      </div>
      {results.length > 0 && (
        <ul className="max-h-48 divide-y divide-neutral-100 overflow-y-auto rounded-xl border border-neutral-200 bg-white">
          {results.map((row) => (
            <li key={row.uuid}>
              <button
                type="button"
                onClick={() => {
                  onChange(row)
                  setTerm('')
                }}
                className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-sm hover:bg-primary-tint"
              >
                <span className="truncate font-medium text-neutral-900">{row.name}</span>
                <span className="shrink-0 text-xs text-neutral-500">{[row.mrn, formatPhone(row.phone)].filter(Boolean).join(' · ')}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {current && results.length === 0 && (
        <p className={`px-1 text-xs ${current.failed ? 'text-error' : 'text-neutral-500'}`}>{current.failed ? 'Patients could not be searched. Check the connection.' : 'No patient found. Press New to add them.'}</p>
      )}
    </div>
  )
}

function NewPatientForm({ initial, onCancel, onSaved }) {
  const looksLikePhone = /^[\d\s+-]+$/.test(initial.trim())
  const [values, setValues] = useState({ name: looksLikePhone ? '' : initial.trim(), phone: looksLikePhone ? initial.trim() : '', gender: 'female' })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  const save = async () => {
    setBusy(true)
    setErrors({})
    try {
      onSaved(await clinicApi.addPatient(values))
    } catch (error) {
      const fields = Object.fromEntries(Object.entries(error?.response?.data?.errors ?? {}).map(([k, m]) => [k, m[0]]))
      setErrors(Object.keys(fields).length ? fields : { name: apiErrorMessage(error) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3.5">
      <p className="text-sm font-semibold text-neutral-800">New patient</p>
      <TextField label="Name *" value={values.name} error={errors.name} onChange={(e) => setValues({ ...values, name: e.target.value })} />
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Phone *" type="tel" placeholder="03xx xxxxxxx" value={values.phone} error={errors.phone} onChange={(e) => setValues({ ...values, phone: e.target.value })} />
        <SelectField
          label="Gender"
          value={values.gender}
          onChange={(e) => setValues({ ...values, gender: e.target.value })}
          options={[
            { value: 'female', label: 'Female' },
            { value: 'male', label: 'Male' },
            { value: 'other', label: 'Other' },
          ]}
        />
      </div>
      <div className="flex gap-2">
        <Button className="flex-1" onClick={save} isLoading={busy} disabled={!values.name.trim() || !values.phone.trim()}>
          Save patient
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  )
}
