import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Pencil, Plus, TriangleAlert } from 'lucide-react'
import { Alert, Button, EmptyState, Skeleton, Tabs } from '@/components/ui'
import { Cell, StatusBadge } from '@/components/clinic/ClinicCells'
import { words } from '@/utils/words'
import { ClinicFormDrawer } from '@/components/clinic/ClinicForm'
import { PhotoTile } from '@/pages/clinic/ClinicGalleryPage'
import { useClinicAccess, useClinicList, useClinicRecord } from '@/hooks/useClinic'
import { CLINIC_RESOURCES, clinicPath } from '@/constants/clinic'
import { formatDate } from '@/utils/format'

const SECTIONS = [
  { value: 'appointments', label: 'Appointments' }, { value: 'consultations', label: 'Consultations' }, { value: 'assessments', label: 'Skin assessments' }, { value: 'sessions', label: 'Sessions' },
  { value: 'photos', label: 'Photos' }, { value: 'follow-ups', label: 'Follow-ups' }, { value: 'patient-packages', label: 'Packages' }, { value: 'invoices', label: 'Invoices' },
]
const INVOICES = {
  title: 'Invoices', resource: 'invoices', module: 'billing', noCreate: true,
  columns: [{ key: 'number', label: 'Invoice' }, { key: 'issued_at', label: 'Date', as: 'datetime' }, { key: 'total', label: 'Total', as: 'money' }, { key: 'remaining', label: 'Due', as: 'money' }, { key: 'status', label: 'Status', as: 'status' }],
}
const configOf = (key) => (key === 'invoices' ? INVOICES : CLINIC_RESOURCES[key])

/** One patient's whole file. */
export function ClinicPatientPage() {
  const { uuid } = useParams()
  const { can } = useClinicAccess()
  const { data: patient, isLoading, isError } = useClinicRecord('patients', uuid)
  const tabs = SECTIONS.filter((s) => can(configOf(s.value).module))
  const [tab, setTab] = useState(null)
  const [editing, setEditing] = useState(false)
  const active = tab ?? tabs[0]?.value

  if (isError) return <Alert variant="danger" title="Patient not found">This file may have been removed.</Alert>
  if (isLoading) return <Skeleton className="h-60 rounded-2xl" />

  const facts = [['Phone', patient.phone], ['Email', patient.email], ['Gender', words(patient.gender)], ['Date of birth', patient.date_of_birth && formatDate(patient.date_of_birth)], ['City', patient.city], ['Skin type', patient.skin_type && words(patient.skin_type)], ['Registered', formatDate(patient.created_at)]].filter(([, v]) => v && v !== '—')
  const clinical = can('consultations')

  return (
    <div className="space-y-4">
      <Link to={clinicPath('patients')} className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-primary"><ArrowLeft size={15} /> Patients</Link>
      <section className="rounded-2xl border border-clinic-line bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start gap-4">
          <span className="font-display flex h-16 w-16 items-center justify-center rounded-full bg-primary text-2xl font-semibold text-white">{patient.name[0]}</span>
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-semibold text-gray-900">{patient.name}</h1>
            <p className="mt-1 flex items-center gap-2 text-sm text-gray-500">{patient.mrn} <StatusBadge status={patient.status} /></p>
          </div>
          {can('patients', 'manage') && <Button variant="outline" leadingIcon={Pencil} onClick={() => setEditing(true)}>Edit</Button>}
        </div>
        {patient.allergies && <p className="mt-4 flex items-center gap-2 rounded-lg bg-red-50 px-4 py-2.5 text-sm font-medium text-red-700"><TriangleAlert size={16} className="shrink-0" /> Allergies: {patient.allergies}</p>}
        <dl className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {facts.map(([label, value]) => <div key={label}><dt className="text-xs text-gray-500">{label}</dt><dd className="mt-0.5 text-sm font-medium break-words text-gray-900">{value}</dd></div>)}
        </dl>
        {[['Medical history', patient.medical_history], ['Clinical notes', patient.notes]].map(([label, value]) => value && <div key={label} className="mt-4"><p className="text-xs text-gray-500">{label}</p><p className="mt-1 text-sm whitespace-pre-line text-gray-800">{value}</p></div>)}
      </section>

      {active && (
        <section className="rounded-2xl border border-clinic-line bg-white p-5">
          <div className="overflow-x-auto"><Tabs tabs={tabs} active={active} onChange={setTab} /></div>
          <PatientSection key={active} config={configOf(active)} patient={patient} />
        </section>
      )}
      <ClinicFormDrawer config={CLINIC_RESOURCES.patients} record={patient} isOpen={editing} onClose={() => setEditing(false)} hidden={clinical ? [] : CLINIC_RESOURCES.patients.fields.filter((f) => f.clinical).map((f) => f.name)} />
    </div>
  )
}

function PatientSection({ config, patient }) {
  const { can } = useClinicAccess()
  const [form, setForm] = useState(null)
  const { data, isLoading } = useClinicList(config.resource, { patient: patient.uuid, per_page: 50 })
  const rows = data?.data ?? []
  const columns = (config.columns ?? []).filter((c) => c.key !== 'patient')
  const mayManage = can(config.module, 'manage') && config.resource !== 'invoices'

  return (
    <div className="mt-4">
      {mayManage && !config.noCreate && <Button size="sm" leadingIcon={Plus} onClick={() => setForm({})}>New {config.singular}</Button>}
      {isLoading ? <Skeleton className="mt-4 h-24" /> : rows.length === 0 ? <EmptyState title="Nothing here yet" className="py-8" /> : config.resource === 'photos' ? (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{rows.map((r) => <PhotoTile key={r.uuid} photo={r} />)}</div>
      ) : (
        <ul className="mt-4 space-y-3">
          {rows.map((row) => (
            <li key={row.uuid} className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-xl border border-gray-100 p-4 sm:grid-cols-3 lg:grid-cols-5">
              {columns.map((c) => <div key={c.key} className="min-w-0 text-sm"><p className="text-xs text-gray-500">{c.label}</p><div className="mt-0.5"><Cell column={c} record={row} /></div></div>)}
              {mayManage && <div className="flex items-end"><button type="button" className="text-sm font-medium text-primary hover:underline" onClick={() => setForm({ record: row })}>Open / edit</button></div>}
            </li>
          ))}
        </ul>
      )}
      <ClinicFormDrawer config={config} record={form?.record} preset={{ patient_uuid: patient.uuid }} presetPatient={patient} isOpen={Boolean(form)} onClose={() => setForm(null)} />
    </div>
  )
}
