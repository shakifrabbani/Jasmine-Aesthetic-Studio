import { useEffect, useState } from 'react'
import { Button, Input, Modal, Select, Spinner, Textarea } from '@/components/ui'
import { useStaffList } from '@/hooks/useStaff'
import { useGeneratePayroll, usePayrollPreview } from '@/hooks/usePayroll'
import { useToast } from '@/hooks/useToast'
import { apiFieldErrors } from '@/utils/apiFieldErrors'
import { formatCurrencyPrecise } from '@/utils/format'
import { currentMonth, monthLabel } from '@/components/payroll/payrollConstants'

function Line({ label, value, negative, strong }) {
  return (
    <div className={`flex justify-between py-1 text-sm ${strong ? 'border-t border-gray-200 pt-2 font-semibold text-gray-900' : 'text-gray-600'}`}>
      <span>{label}</span>
      <span className={negative && value > 0 ? 'text-red-600' : ''}>
        {negative && value > 0 ? '−' : ''}
        {formatCurrencyPrecise(value)}
      </span>
    </div>
  )
}

/** Pick a staff member and a month, see exactly what would be paid, then create the draft payroll. */
export function GeneratePayrollModal({ isOpen, onClose, defaultPeriod, onGenerated }) {
  const toast = useToast()
  const [staffUuid, setStaffUuid] = useState('')
  const [period, setPeriod] = useState(defaultPeriod ?? currentMonth())
  const [notes, setNotes] = useState('')
  const [serverError, setServerError] = useState(null)

  const staffQuery = useStaffList({ per_page: 100, 'filter[status]': 'active' })
  const preview = usePayrollPreview({ staff_uuid: staffUuid, period }, isOpen && staffUuid && period)
  const generate = useGeneratePayroll()

  useEffect(() => {
    if (!isOpen) return
    setStaffUuid('')
    setPeriod(defaultPeriod ?? currentMonth())
    setNotes('')
    setServerError(null)
  }, [isOpen, defaultPeriod])

  const options = (staffQuery.data?.data ?? []).map((member) => ({ value: member.uuid, label: member.name }))
  const previewError = apiFieldErrors(preview.error)
  const previewMessage = preview.error ? Object.values(previewError.fields)[0] ?? previewError.message : null
  const data = preview.data

  const submit = () => {
    setServerError(null)
    generate.mutate(
      { staff_uuid: staffUuid, period, notes: notes || undefined },
      {
        onSuccess: (payroll) => {
          toast.success('Payroll generated', `Draft payroll for ${monthLabel(period)} is ready to review.`)
          onGenerated?.(payroll)
          onClose()
        },
        onError: (error) => {
          const { fields, message } = apiFieldErrors(error)
          setServerError(Object.values(fields)[0] ?? message)
        },
      },
    )
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Generate payroll"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} isLoading={generate.isPending} disabled={!staffUuid || !period || Boolean(previewMessage) || !data}>
            Generate draft
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Select label="Staff member" placeholder="Choose…" options={options} value={staffUuid} onChange={(e) => setStaffUuid(e.target.value)} />
          <Input label="Month" type="month" value={period} max={currentMonth()} onChange={(e) => setPeriod(e.target.value)} />
        </div>

        {staffUuid && preview.isLoading && <Spinner size="sm" />}
        {previewMessage && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{previewMessage}</p>}

        {data && (
          <div className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-3">
            <p className="mb-1 text-xs font-medium uppercase tracking-wide text-gray-500">
              {data.salary_type_label} · {monthLabel(data.period)}
            </p>
            <Line label="Base salary" value={data.base_amount} />
            {data.commission_amount !== 0 && <Line label={`Commission (${data.commission_sales} sale${data.commission_sales === 1 ? '' : 's'}${data.clawbacks ? `, ${data.clawbacks} taken back` : ''})`} value={data.commission_amount} />}
            {data.incentive_amount > 0 && <Line label={`Incentive (sales ${formatCurrencyPrecise(data.period_sales)})`} value={data.incentive_amount} />}
            {data.other_earnings > 0 && <Line label="Bonuses & other earnings" value={data.other_earnings} />}
            <Line label="Gross" value={data.gross_amount} strong />
            {data.other_deductions > 0 && <Line label="Deductions" value={data.other_deductions} negative />}
            {data.advance_recovery > 0 && <Line label="Advance recovery" value={data.advance_recovery} negative />}
            <Line label="Net payable" value={data.net_payable} strong />
          </div>
        )}

        <Textarea label="Notes (optional)" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
        {serverError && <p className="text-sm text-red-600">{serverError}</p>}
      </div>
    </Modal>
  )
}
