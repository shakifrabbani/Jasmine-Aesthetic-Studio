import { useState } from 'react'
import { Button, Input, Modal, Select } from '@/components/ui'
import { useClinicMutation } from '@/hooks/useClinic'
import { useToast } from '@/hooks/useToast'
import { clinicApi } from '@/services/api/clinic'
import { formatCurrency } from '@/utils/format'

const METHODS = [{ value: 'bank_transfer', label: 'Bank transfer' }, { value: 'cash', label: 'Cash' }, { value: 'card', label: 'Card' }, { value: 'online', label: 'Online' }]

/** A payment to a supplier on account (not against one purchase): what is owed goes down by it. */
export function SupplierPayment({ supplier, onClose }) {
  const toast = useToast()
  const [values, setValues] = useState({ amount: '', method: 'bank_transfer', reference: '' })
  const pay = useClinicMutation((v) => clinicApi.paySupplier(supplier.uuid, v))
  const submit = (e) => {
    e.preventDefault()
    pay.mutate({ ...values, amount: Number(values.amount) }, {
      onSuccess: (s) => {
        toast.success(`Paid ${supplier.name}. Now owed: ${formatCurrency(s.balance)}`)
        onClose()
      },
      onError: (err) => toast.error('Not saved', Object.values(err.response?.data?.errors ?? {})[0]?.[0] ?? err.response?.data?.message ?? 'Please try again.'),
    })
  }

  return (
    <Modal isOpen onClose={onClose} title={`Pay ${supplier.name}`} size="sm">
      <form onSubmit={submit} className="space-y-3">
        <p className="text-sm text-gray-600">Owed now: <strong>{formatCurrency(supplier.balance ?? 0)}</strong>. To pay one purchase, open it under Purchases.</p>
        <Input label="Amount (PKR) *" type="number" min="0.01" step="0.01" value={values.amount} onChange={(e) => setValues({ ...values, amount: e.target.value })} />
        <Select label="How" value={values.method} onChange={(e) => setValues({ ...values, method: e.target.value })} options={METHODS} />
        <Input label="Reference" value={values.reference} onChange={(e) => setValues({ ...values, reference: e.target.value })} placeholder="Cheque or transfer no." />
        <Button type="submit" className="w-full" isLoading={pay.isPending} disabled={!Number(values.amount)}>Record payment</Button>
      </form>
    </Modal>
  )
}
