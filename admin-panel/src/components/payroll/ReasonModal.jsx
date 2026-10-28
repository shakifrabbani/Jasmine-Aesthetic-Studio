import { useEffect, useState } from 'react'
import { Button, Modal, Textarea } from '@/components/ui'

/**
 * Voiding a payroll, reversing a payment and cancelling an advance all
 * rewrite money history, so each asks for a written reason first — it goes
 * on the audit trail.
 */
export function ReasonModal({ isOpen, onClose, title, description, confirmLabel = 'Confirm', isLoading, error, onConfirm }) {
  const [reason, setReason] = useState('')

  useEffect(() => {
    if (isOpen) setReason('')
  }, [isOpen])

  const tooShort = reason.trim().length < 3

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="danger" onClick={() => onConfirm(reason.trim())} isLoading={isLoading} disabled={tooShort}>
            {confirmLabel}
          </Button>
        </div>
      }
    >
      <div className="space-y-3">
        {description && <p className="text-sm text-gray-600">{description}</p>}
        <Textarea label="Reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why is this being changed?" error={error} />
      </div>
    </Modal>
  )
}
