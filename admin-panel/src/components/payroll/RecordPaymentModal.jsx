import { useEffect, useState } from 'react'
import { Button, Input, Modal, Select } from '@/components/ui'
import { usePayPayroll } from '@/hooks/usePayroll'
import { useToast } from '@/hooks/useToast'
import { apiFieldErrors } from '@/utils/apiFieldErrors'
import { formatCurrencyPrecise } from '@/utils/format'
import { PAYMENT_METHOD_OPTIONS, todayISO } from '@/components/payroll/payrollConstants'

const empty = { amount: '', method: 'cash', paid_on: todayISO(), reference: '', notes: '' }

/** One instalment of an approved payroll. The amount starts at the full balance; type less to pay in parts. */
export function RecordPaymentModal({ isOpen, onClose, payroll }) {
  const toast = useToast()
  const pay = usePayPayroll()
  const [values, setValues] = useState(empty)
  const [receipt, setReceipt] = useState(null)
  const [errors, setErrors] = useState({})

  const remaining = payroll?.remaining_balance ?? 0

  useEffect(() => {
    if (!isOpen) return
    setValues({ ...empty, paid_on: todayISO(), amount: remaining ? String(remaining) : '' })
    setReceipt(null)
    setErrors({})
  }, [isOpen, remaining])

  const set = (field) => (e) => setValues((v) => ({ ...v, [field]: e.target.value }))
  const amount = Number(values.amount)
  const tooMuch = amount > remaining + 0.001

  const submit = () => {
    setErrors({})
    pay.mutate(
      { uuid: payroll.uuid, values: { ...values, amount, reference: values.reference || undefined, notes: values.notes || undefined, receipt: receipt || undefined } },
      {
        onSuccess: () => {
          toast.success('Payment recorded', `${formatCurrencyPrecise(amount)} paid to ${payroll.staff?.name}.`)
          onClose()
        },
        onError: (error) => {
          const { fields, message } = apiFieldErrors(error)
          setErrors(message ? { general: message } : fields)
        },
      },
    )
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Pay ${payroll?.staff?.name ?? ''}`}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} isLoading={pay.isPending} disabled={!(amount > 0) || tooMuch}>
            Record payment
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex justify-between rounded-lg bg-gray-50 px-4 py-3 text-sm">
          <div>
            <p className="text-gray-500">Net payable</p>
            <p className="font-semibold text-gray-900">{formatCurrencyPrecise(payroll?.net_payable)}</p>
          </div>
          <div>
            <p className="text-gray-500">Paid so far</p>
            <p className="font-semibold text-gray-900">{formatCurrencyPrecise(payroll?.paid_amount)}</p>
          </div>
          <div className="text-right">
            <p className="text-gray-500">Remaining</p>
            <p className="font-semibold text-primary-hover">{formatCurrencyPrecise(remaining)}</p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label="Amount"
            type="number"
            min="0.01"
            step="0.01"
            value={values.amount}
            onChange={set('amount')}
            error={errors.amount ?? (tooMuch ? `Only ${formatCurrencyPrecise(remaining)} is still owed.` : undefined)}
          />
          <Select label="Method" options={PAYMENT_METHOD_OPTIONS} value={values.method} onChange={set('method')} error={errors.method} />
          <Input label="Date paid" type="date" max={todayISO()} value={values.paid_on} onChange={set('paid_on')} error={errors.paid_on} />
          <Input label="Reference / transaction ID" value={values.reference} onChange={set('reference')} error={errors.reference} />
        </div>
        <Input label="Notes" value={values.notes} onChange={set('notes')} error={errors.notes} />
        <div>
          <label htmlFor="payroll-receipt" className="mb-1 block text-sm font-medium text-gray-700">
            Receipt (optional)
          </label>
          <input id="payroll-receipt" type="file" accept="image/*,application/pdf" onChange={(e) => setReceipt(e.target.files?.[0] ?? null)} className="block w-full text-sm text-gray-600 file:mr-3 file:rounded-lg file:border-0 file:bg-gray-100 file:px-3 file:py-2 file:text-sm file:font-medium" />
          {errors.receipt && <p className="mt-1 text-xs text-red-600">{errors.receipt}</p>}
        </div>
        {errors.general && <p className="text-sm text-red-600">{errors.general}</p>}
      </div>
    </Modal>
  )
}
