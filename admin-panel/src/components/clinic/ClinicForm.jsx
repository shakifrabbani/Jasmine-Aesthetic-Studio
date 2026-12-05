import { useEffect, useId, useRef, useState } from 'react'
import { ImagePlus, Search, X } from 'lucide-react'
import { Button, Checkbox, Drawer, Input, Select, Textarea } from '@/components/ui'
import { useClinicLookup, useClinicMutation, useDebounced } from '@/hooks/useClinic'
import { clinicApi } from '@/services/api/clinic'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/utils/cn'
import { PricingFields } from '@/components/pricing/PricingFields'
import { MediaField } from '@/components/clinic/MediaField'
import { MedicinesField } from '@/components/clinic/MedicinesField'
import { medicinesPayload, medicinesValue } from '@/utils/medicines'
import { PackagingField } from '@/components/clinic/PackagingField'
import { packagingPayload, packagingValue } from '@/utils/packaging'
import { pricingErrors, pricingPayload, pricingValues } from '@/utils/pricing'

/** An API timestamp as the value of a datetime-local input, in local time. */
function toLocalInput(value) {
  if (!value) return ''
  const d = new Date(value)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

function initialValue(field, record, preset) {
  if (preset && field.name in preset) return preset[field.name]
  if (record) {
    if (field.type === 'image' || field.type === 'media') return null
    if (field.type === 'pricing') return pricingValues(record)
    if (field.type === 'medicines') return medicinesValue(record)
    if (field.type === 'packaging') return packagingValue(record)
    if (field.type === 'section') return null
    if (field.type === 'patient' || field.type === 'lookup') return record[field.from]?.uuid ?? ''
    if (field.type === 'datetime') return toLocalInput(record[field.name])
    if (field.type === 'checkbox') return Boolean(record[field.name])
    return record[field.name] ?? ''
  }
  const initial = typeof field.initial === 'function' ? field.initial() : field.initial
  if (field.type === 'pricing') return pricingValues(null)
  if (field.type === 'medicines' || field.type === 'packaging') return []
  if (field.type === 'section') return null
  return initial ?? (field.type === 'checkbox' ? false : field.type === 'image' || field.type === 'media' ? null : '')
}

/** Finds a patient by name, phone or file number. */
export function PatientPicker({ label = 'Patient', value, selected, onChange, error, required }) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [term, setTerm] = useState('')
  const [chosen, setChosen] = useState(selected ?? null)
  const search = useDebounced(term)
  const { data = [], isFetching } = useClinicLookup('patients', { search }, open)
  const box = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const close = (e) => !box.current?.contains(e.target) && setOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  const pick = (patient) => {
    setChosen(patient)
    onChange(patient?.uuid ?? '', patient)
    setOpen(false)
    setTerm('')
  }

  return (
    <div className="relative w-full" ref={box}>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-gray-700">
        {label}
        {required && ' *'}
      </label>
      {value && chosen ? (
        <div className="flex h-10 items-center justify-between rounded-lg border border-gray-300 bg-white pl-3 pr-1 text-sm">
          <span className="truncate text-gray-900">
            {chosen.name} <span className="text-gray-400">{chosen.mrn}</span>
          </span>
          <button type="button" onClick={() => pick(null)} className="rounded-md p-1.5 text-gray-400 hover:bg-gray-100" aria-label="Choose another patient">
            <X size={15} />
          </button>
        </div>
      ) : (
        <Input id={id} autoComplete="off" leadingIcon={Search} placeholder="Name, phone or file number" value={term} error={error} onFocus={() => setOpen(true)} onChange={(e) => { setTerm(e.target.value); setOpen(true) }} />
      )}
      {open && !(value && chosen) && (
        <ul className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-gray-200 bg-white py-1 shadow-lg">
          {data.map((p) => (
            <li key={p.uuid}>
              <button type="button" onClick={() => pick(p)} className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-primary-tint">
                <span className="truncate font-medium text-gray-900">{p.name}</span>
                <span className="shrink-0 text-xs text-gray-500">{p.mrn} · {p.phone}</span>
              </button>
            </li>
          ))}
          {data.length === 0 && <li className="px-3 py-2 text-sm text-gray-500">{isFetching ? 'Searching…' : 'No patient found.'}</li>}
        </ul>
      )}
    </div>
  )
}

function LookupSelect({ field, value, current, dependsOn, onChange, error }) {
  const waits = field.dependsOn && !dependsOn
  const params = field.dependsOn ? { patient: dependsOn } : {}
  const { data = [] } = useClinicLookup(field.resource, params, !waits)
  const options = [...data.map((r) => ({ value: r.uuid, label: r.sessions_left === undefined ? r.name : `${r.name} (${r.sessions_left} left)` }))]
  // Something since made inactive still shows on the record that uses it.
  if (current && !options.some((o) => o.value === current.uuid)) options.unshift({ value: current.uuid, label: current.name })

  return <Select label={`${field.label}${field.required ? ' *' : ''}`} value={value} error={error} disabled={waits} onChange={(e) => onChange(e.target.value)} options={[{ value: '', label: waits ? 'Choose the patient first' : '—' }, ...options]} />
}

/**
 * A picture for the record. With `field.pdf`, a PDF may be chosen too: its
 * first page is drawn here in the browser and uploaded as the picture (the
 * API takes pictures only), e.g. a scanned certificate.
 */
function ImageField({ field, value, currentUrl, onChange, error }) {
  const [preview, setPreview] = useState(null)
  const [converting, setConverting] = useState(false)
  const [problem, setProblem] = useState(null)
  useEffect(() => {
    if (!value) {
      setPreview(null)
      return undefined
    }
    const url = URL.createObjectURL(value)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [value])
  const shown = preview ?? currentUrl

  const choose = async (file) => {
    setProblem(null)
    if (!file || file.type !== 'application/pdf') {
      onChange(file ?? null)
      return
    }
    setConverting(true)
    try {
      const { pdfFirstPageAsImage } = await import('@/utils/pdfToImage')
      onChange(await pdfFirstPageAsImage(file))
    } catch {
      setProblem('This PDF could not be read. Try another file, or a photo of the certificate.')
    } finally {
      setConverting(false)
    }
  }

  return (
    <div>
      <p className="mb-1 text-sm font-medium text-gray-700">{field.label}</p>
      <label className={cn('flex cursor-pointer items-center gap-4 rounded-lg border border-dashed p-3 hover:border-primary/50', error || problem ? 'border-red-400' : 'border-gray-300')}>
        <span className={cn('flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-primary-tint text-primary', field.pdf ? 'h-28 w-20' : 'h-20 w-20')}>
          {shown ? <img src={shown} alt="" className={cn('h-full w-full', field.pdf ? 'object-contain' : 'object-cover')} /> : <ImagePlus size={22} />}
        </span>
        <span className="text-sm text-gray-600">
          {converting ? 'Turning the PDF into a picture…' : (value?.name ?? (field.pdf ? 'Choose a PDF or a photo (JPG, PNG or WebP, up to 8 MB)' : 'Choose a photo (JPG, PNG or WebP, up to 8 MB)'))}
          {field.hint && <span className="mt-1 block text-xs text-gray-500">{field.hint}</span>}
        </span>
        <input type="file" accept={field.pdf ? 'application/pdf,image/jpeg,image/png,image/webp' : 'image/jpeg,image/png,image/webp'} className="sr-only" disabled={converting} onChange={(e) => choose(e.target.files?.[0] ?? null)} />
      </label>
      {(problem || error) && <p className="mt-1 text-xs text-red-600">{problem ?? error}</p>}
    </div>
  )
}

/** The add / edit drawer for any clinic record, drawn from its field list. */
export function ClinicFormDrawer({ config, record, preset, presetPatient, isOpen, onClose, hidden = [] }) {
  return isOpen ? <FormBody key={record?.uuid ?? 'new'} {...{ config, record, preset, presetPatient, onClose, hidden }} /> : null
}

function FormBody({ config, record, preset, presetPatient, onClose, hidden }) {
  const toast = useToast()
  const fields = config.fields.filter((f) => !hidden.includes(f.name) && !(record && f.createOnly))
  const [values, setValues] = useState(() => Object.fromEntries(fields.map((f) => [f.name, initialValue(f, record, preset)])))
  const [errors, setErrors] = useState({})
  // How far a large upload (a gallery video) has got, 0–100, while it is sent.
  const [progress, setProgress] = useState(null)
  const save = useClinicMutation((payload) =>
    clinicApi.save(config.resource, record?.uuid, payload, { onUploadProgress: (e) => e.total && setProgress(Math.round((e.loaded / e.total) * 100)) }),
  )

  const set = (name, value) => {
    setValues((v) => ({ ...v, [name]: value, ...(name === 'patient_uuid' && 'patient_package_uuid' in v ? { patient_package_uuid: '' } : {}) }))
    setErrors((e) => ({ ...e, [name]: undefined }))
  }

  const submit = (event) => {
    event.preventDefault()
    const missing = fields.filter((f) => (f.required && (values[f.name] === '' || values[f.name] === null)) || (f.requiredOnCreate && !record && !values[f.name]))
    const priced = fields.find((f) => f.type === 'pricing')
    const pricingProblems = priced ? pricingErrors(values[priced.name]) : {}
    if (missing.length > 0 || Object.keys(pricingProblems).length > 0) {
      setErrors({ ...Object.fromEntries(missing.map((f) => [f.name, 'Required'])), ...pricingProblems })
      return
    }
    const payload = { ...config.fixed }
    for (const f of fields) {
      const v = values[f.name]
      if (f.type === 'image') {
        if (v) payload[f.name] = v
      } else if (f.type === 'media') {
        // The photo or video, and for a video the still taken from it.
        if (v?.file) payload[f.name] = v.file
        if (v?.poster) payload.poster = v.poster
      } else if (f.type === 'section') {
        // A heading, not a value.
      } else if (f.type === 'packaging') {
        payload[f.name] = packagingPayload(v)
      } else if (f.type === 'medicines') {
        payload[f.name] = medicinesPayload(v)
      } else if (f.type === 'pricing') {
        Object.assign(payload, Object.fromEntries(Object.entries(pricingPayload(v)).map(([k, x]) => [k, x === '' ? null : x])))
      } else payload[f.name] = v === '' ? null : v
    }
    // Multipart drops nulls, so an emptied field is sent as an empty string (the API reads it as null).
    if (Object.values(payload).some((v) => v instanceof File)) for (const k of Object.keys(payload)) if (payload[k] === null) payload[k] = ''

    setProgress(null)
    save.mutate(payload, {
      onSettled: () => setProgress(null),
      onSuccess: () => {
        toast.success(`${config.singular[0].toUpperCase()}${config.singular.slice(1)} saved`)
        onClose()
      },
      onError: (error) => {
        const fieldErrors = error.response?.data?.errors
        if (fieldErrors) {
          const flat = Object.fromEntries(Object.entries(fieldErrors).map(([k, m]) => [k.startsWith('price_options') ? 'price_options' : k, m[0]]))
          setErrors(flat)
          const pricingKeys = ['price', 'max_price', 'price_options', 'price_note']
          // A list's row errors ("medicines.0.quantity") show on the list's own field.
          const unseen = Object.entries(flat).filter(([k]) => !fields.some((f) => f.name === k.split('.')[0]) && !(pricingKeys.includes(k) && fields.some((f) => f.type === 'pricing')))
          if (unseen.length > 0) toast.error('Not saved', unseen[0][1])
        } else toast.error('Not saved', error.response?.data?.message ?? 'Please check your connection and try again.')
      },
    })
  }

  return (
    <Drawer
      isOpen
      onClose={onClose}
      size="lg"
      title={record ? `Edit ${config.singular}` : `New ${config.singular}`}
      footer={
        <div className="flex justify-end gap-2">
          {save.isPending && progress !== null && progress < 100 && <span className="mr-auto self-center text-sm text-gray-600">Uploading… {progress}%</span>}
          {save.isPending && progress === 100 && <span className="mr-auto self-center text-sm text-gray-600">Saving…</span>}
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="clinic-form" isLoading={save.isPending}>Save</Button>
        </div>
      }
    >
      <form id="clinic-form" onSubmit={submit} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {fields.map((f) => {
          const error = errors[f.name]
          const label = `${f.label}${f.required ? ' *' : ''}`
          const common = { label, error, value: values[f.name], onChange: (e) => set(f.name, e.target.value), placeholder: f.placeholder }
          return (
            <div key={f.name} className={cn(f.wide && 'sm:col-span-2')}>
              {f.type === 'patient' ? (
                <PatientPicker required={f.required} value={values[f.name]} selected={record?.patient ?? presetPatient} error={error} onChange={(uuid) => set(f.name, uuid)} />
              ) : f.type === 'lookup' ? (
                <LookupSelect field={f} value={values[f.name]} current={record?.[f.from]} dependsOn={f.dependsOn && values[f.dependsOn]} error={error} onChange={(v) => set(f.name, v)} />
              ) : f.type === 'select' ? (
                <Select {...common} options={f.required ? f.options : [{ value: '', label: '—' }, ...f.options]} />
              ) : f.type === 'textarea' ? (
                <Textarea {...common} rows={3} />
              ) : f.type === 'checkbox' ? (
                <div className="flex min-h-10 flex-col justify-center sm:pt-6">
                  <Checkbox label={f.label} checked={values[f.name]} onChange={(e) => set(f.name, e.target.checked)} />
                  {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
                </div>
              ) : f.type === 'section' ? (
                <div className="border-b border-gray-200 pb-1 pt-2">
                  <p className="text-sm font-semibold text-gray-900">{f.label}</p>
                  {f.hint && <p className="text-xs text-gray-500">{f.hint}</p>}
                </div>
              ) : f.type === 'packaging' ? (
                <PackagingField value={values[f.name]} values={values} errors={errors} onChange={(next) => set(f.name, next)} />
              ) : f.type === 'medicines' ? (
                <MedicinesField value={values[f.name]} errors={errors} onChange={(next) => set(f.name, next)} />
              ) : f.type === 'pricing' ? (
                <PricingFields value={values[f.name]} onChange={(next) => set(f.name, next)} errors={errors} presets={false} />
              ) : f.type === 'media' ? (
                <MediaField field={f} value={values[f.name]} current={record} error={error ?? errors.poster} onChange={(v) => set(f.name, v)} />
              ) : f.type === 'image' ? (
                <ImageField field={f} value={values[f.name]} currentUrl={f.from ? record?.[f.from] : null} error={error} onChange={(file) => set(f.name, file)} />
              ) : (
                <>
                  <Input
                    {...common}
                    list={f.suggestions ? `clinic-${f.name}` : undefined}
                    type={{ date: 'date', datetime: 'datetime-local', number: 'number', money: 'number', score: 'number', email: 'email' }[f.type] ?? 'text'}
                    step={f.type === 'money' ? '0.01' : undefined}
                    min={['number', 'money', 'score'].includes(f.type) ? 0 : undefined}
                    max={f.type === 'score' ? 10 : undefined}
                  />
                  {f.suggestions && <datalist id={`clinic-${f.name}`}>{f.suggestions.map((s) => <option key={s} value={s} />)}</datalist>}
                  {f.help && <p className="mt-1 text-xs text-gray-500">{typeof f.help === 'function' ? f.help(values) : f.help}</p>}
                </>
              )}
            </div>
          )
        })}
      </form>
    </Drawer>
  )
}
