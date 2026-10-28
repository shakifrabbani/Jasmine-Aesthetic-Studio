import { useEffect, useState } from 'react'
import { Banknote } from 'lucide-react'
import { Badge, Button, Input, Modal, Select, Spinner } from '@/components/ui'
import { COMMISSION_BASIS_OPTIONS, SALARY_TYPE_OPTIONS, todayISO } from '@/components/payroll/payrollConstants'
import { useSalaryProfile, useSaveSalaryProfile } from '@/hooks/usePayroll'
import { useServicesList } from '@/hooks/useServices'
import { useToast } from '@/hooks/useToast'
import { apiFieldErrors } from '@/utils/apiFieldErrors'
import { formatCurrencyPrecise, formatDate } from '@/utils/format'

const INCENTIVE_TYPE_OPTIONS = [
  { value: 'fixed', label: 'Fixed amount (Rs.)' },
  { value: 'percentage', label: 'Percentage of sales above target' },
]

const emptyTerms = {
  effective_from: '',
  salary_type: 'fixed',
  base_salary: '',
  commission_basis: 'services',
  commission_rate: '',
  service_uuids: [],
  incentive_type: 'fixed',
  incentive_value: '',
  incentive_target: '',
  notes: '',
}

/** One line describing a profile's pay structure. */
function termsSummary(profile) {
  const parts = []
  if (profile.salary_type !== 'commission_only') parts.push(`${formatCurrencyPrecise(profile.base_salary)} / month`)
  if (profile.salary_type === 'fixed_commission' || profile.salary_type === 'commission_only') {
    const basis = profile.commission_basis === 'selected_services' && profile.services?.length ? `${profile.services.length} selected service${profile.services.length === 1 ? '' : 's'}` : profile.commission_basis_label?.toLowerCase()
    parts.push(`${profile.commission_rate}% commission on ${basis}`)
  }
  if (profile.salary_type === 'fixed_incentive') {
    parts.push(
      profile.incentive_type === 'percentage'
        ? `${profile.incentive_value}% of sales above ${formatCurrencyPrecise(profile.incentive_target)}`
        : `${formatCurrencyPrecise(profile.incentive_value)} when sales reach ${formatCurrencyPrecise(profile.incentive_target)}`,
    )
  }
  return parts.join(' · ')
}

function TermsModal({ isOpen, onClose, staffUuid, staffName }) {
  const toast = useToast()
  const save = useSaveSalaryProfile(staffUuid)
  const services = useServicesList({ per_page: 200 })
  const [values, setValues] = useState(emptyTerms)
  const [errors, setErrors] = useState({})

  useEffect(() => {
    if (!isOpen) return
    setValues({ ...emptyTerms, effective_from: todayISO() })
    setErrors({})
  }, [isOpen])

  const set = (field) => (e) => setValues((v) => ({ ...v, [field]: e.target.value }))
  const type = values.salary_type
  const paysBase = type !== 'commission_only'
  const paysCommission = type === 'fixed_commission' || type === 'commission_only'
  const paysIncentive = type === 'fixed_incentive'
  const serviceList = services.data?.data ?? []

  const toggleService = (uuid) =>
    setValues((v) => ({ ...v, service_uuids: v.service_uuids.includes(uuid) ? v.service_uuids.filter((id) => id !== uuid) : [...v.service_uuids, uuid] }))

  const submit = () => {
    setErrors({})
    const payload = {
      effective_from: values.effective_from,
      salary_type: type,
      notes: values.notes || undefined,
      ...(paysBase && { base_salary: Number(values.base_salary) }),
      ...(paysCommission && {
        commission_basis: values.commission_basis,
        commission_rate: Number(values.commission_rate),
        ...(values.commission_basis === 'selected_services' && { service_uuids: values.service_uuids }),
      }),
      ...(paysIncentive && {
        incentive_type: values.incentive_type,
        incentive_value: Number(values.incentive_value),
        incentive_target: Number(values.incentive_target || 0),
      }),
    }

    save.mutate(payload, {
      onSuccess: () => {
        toast.success('Pay terms saved', `Applies to ${staffName} from ${formatDate(values.effective_from)}.`)
        onClose()
      },
      onError: (error) => {
        const { fields, message } = apiFieldErrors(error)
        setErrors(message ? { general: message } : fields)
      },
    })
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title={`Pay terms — ${staffName}`}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} isLoading={save.isPending}>
            Save pay terms
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <p className="rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-600">
          A change is added as a new entry from the date you choose — months before it keep being calculated on the old terms.
        </p>

        <div className="grid gap-3 sm:grid-cols-2">
          <Input label="Effective from" type="date" value={values.effective_from} onChange={set('effective_from')} error={errors.effective_from} />
          <Select label="Salary type" options={SALARY_TYPE_OPTIONS} value={type} onChange={set('salary_type')} error={errors.salary_type} />
        </div>

        {paysBase && <Input label="Fixed monthly salary" type="number" min="0" step="0.01" value={values.base_salary} onChange={set('base_salary')} error={errors.base_salary} />}

        {paysCommission && (
          <div className="space-y-3 rounded-lg border border-gray-200 p-3">
            <p className="text-sm font-medium text-gray-700">Commission</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Select label="Earned on" options={COMMISSION_BASIS_OPTIONS} value={values.commission_basis} onChange={set('commission_basis')} error={errors.commission_basis} />
              <Input label="Rate (%)" type="number" min="0" max="100" step="0.01" value={values.commission_rate} onChange={set('commission_rate')} error={errors.commission_rate} />
            </div>
            {values.commission_basis === 'selected_services' && (
              <div>
                <p className="mb-1 text-sm font-medium text-gray-700">Services that earn commission</p>
                <div className="grid max-h-40 gap-1 overflow-y-auto rounded-lg border border-gray-200 p-2 sm:grid-cols-2">
                  {serviceList.map((service) => (
                    <label key={service.uuid} className="flex items-center gap-2 text-sm text-gray-700">
                      <input type="checkbox" checked={values.service_uuids.includes(service.uuid)} onChange={() => toggleService(service.uuid)} />
                      <span className="truncate">{service.name}</span>
                    </label>
                  ))}
                </div>
                {errors.service_uuids && <p className="mt-1 text-xs text-red-600">{errors.service_uuids}</p>}
              </div>
            )}
            <p className="text-xs text-gray-500">Only fully paid, unrefunded bills count — and each sale is paid out once.</p>
          </div>
        )}

        {paysIncentive && (
          <div className="space-y-3 rounded-lg border border-gray-200 p-3">
            <p className="text-sm font-medium text-gray-700">Incentive</p>
            <div className="grid gap-3 sm:grid-cols-3">
              <Select label="Type" options={INCENTIVE_TYPE_OPTIONS} value={values.incentive_type} onChange={set('incentive_type')} error={errors.incentive_type} />
              <Input label={values.incentive_type === 'percentage' ? 'Percent (%)' : 'Amount'} type="number" min="0" step="0.01" value={values.incentive_value} onChange={set('incentive_value')} error={errors.incentive_value} />
              <Input label="Monthly sales target" type="number" min="0" step="0.01" value={values.incentive_target} onChange={set('incentive_target')} error={errors.incentive_target} />
            </div>
          </div>
        )}

        <Input label="Notes" value={values.notes} onChange={set('notes')} error={errors.notes} />
        {errors.general && <p className="text-sm text-red-600">{errors.general}</p>}
      </div>
    </Modal>
  )
}

/** A staff member's current pay terms, their history, and what they still owe in advances. */
export function SalaryProfileSection({ staff, isOpen }) {
  const { data, isLoading } = useSalaryProfile(staff.uuid, isOpen)
  const [editing, setEditing] = useState(false)

  if (isLoading || !data) return <Spinner size="sm" />

  return (
    <div className="space-y-3">
      {data.current ? (
        <div className="rounded-lg border border-gray-200 px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <Badge variant="primary">{data.current.salary_type_label}</Badge>
            <span className="text-xs text-gray-400">since {formatDate(data.current.effective_from)}</span>
          </div>
          <p className="mt-2 text-sm text-gray-700">{termsSummary(data.current)}</p>
        </div>
      ) : (
        <p className="text-sm text-gray-400">No pay terms set yet — payroll can’t be generated until they are.</p>
      )}

      {data.advance_outstanding > 0 && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">Owes {formatCurrencyPrecise(data.advance_outstanding)} in advances, recovered through payroll.</p>
      )}

      <Button size="sm" leadingIcon={Banknote} onClick={() => setEditing(true)}>
        {data.current ? 'Change pay terms' : 'Set pay terms'}
      </Button>

      {data.history.length > 1 && (
        <details className="text-sm">
          <summary className="cursor-pointer select-none text-gray-500">Salary history ({data.history.length})</summary>
          <ul className="mt-2 space-y-1.5">
            {data.history.map((profile) => (
              <li key={profile.uuid} className="flex justify-between gap-3 text-xs text-gray-600">
                <span>{formatDate(profile.effective_from)}</span>
                <span className="text-right">{termsSummary(profile)}</span>
              </li>
            ))}
          </ul>
        </details>
      )}

      <TermsModal isOpen={editing} onClose={() => setEditing(false)} staffUuid={staff.uuid} staffName={staff.name} />
    </div>
  )
}
