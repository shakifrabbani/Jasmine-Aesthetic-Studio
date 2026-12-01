import { useState } from 'react'
import { ArrowDown, ArrowUp, Award, EyeOff, Pencil, Plus, Trash2 } from 'lucide-react'
import { Alert, Badge, Button, EmptyState, Modal, Skeleton } from '@/components/ui'
import { ClinicFormDrawer } from '@/components/clinic/ClinicForm'
import { ClinicPageHeader } from '@/pages/clinic/ClinicResourcePage'
import { useClinicAccess, useClinicList, useClinicMutation } from '@/hooks/useClinic'
import { useToast } from '@/hooks/useToast'
import { clinicApi } from '@/services/api/clinic'
import { CLINIC_RESOURCES } from '@/constants/clinic'

const config = CLINIC_RESOURCES.certificates

/**
 * The clinic's certificates as the website shows them: picture and caption,
 * in order. The arrows move one up or down (saved at once); the pencil edits
 * the caption or replaces the picture; the bin removes it (clinic admin).
 */
export function ClinicCertificatesPage() {
  const toast = useToast()
  const { can, isAdmin } = useClinicAccess()
  const [form, setForm] = useState(null)
  const [toDelete, setToDelete] = useState(null)
  const [moving, setMoving] = useState(null) // the order being saved, shown meanwhile
  const { data, isLoading, isError } = useClinicList(config.resource, { per_page: 100 })
  const reorder = useClinicMutation((uuids) => clinicApi.reorder(config.resource, uuids))
  const remove = useClinicMutation((uuid) => clinicApi.destroy(config.resource, uuid))
  const mayManage = can(config.module, 'manage')
  const rows = moving ?? data?.data ?? []

  const move = (index, step) => {
    const next = [...rows]
    const [row] = next.splice(index, 1)
    next.splice(index + step, 0, row)
    setMoving(next)
    reorder.mutate(
      next.map((r) => r.uuid),
      {
        onSuccess: () => toast.success('Order saved'),
        onError: (e) => toast.error('Order not saved', e.response?.data?.errors?.uuids?.[0] ?? 'Please try again.'),
        onSettled: () => setMoving(null),
      },
    )
  }

  const runDelete = () =>
    remove.mutate(toDelete.uuid, {
      onSuccess: () => {
        toast.success('Certificate deleted')
        setToDelete(null)
      },
      onError: (e) => toast.error('Not deleted', e.response?.data?.message ?? 'Please try again.'),
    })

  return (
    <div className="space-y-4">
      <ClinicPageHeader title={config.title} hint={config.hint}>
        {mayManage && (
          <Button leadingIcon={Plus} onClick={() => setForm({})}>
            New certificate
          </Button>
        )}
      </ClinicPageHeader>

      {isError ? (
        <Alert variant="danger">The certificates could not be loaded.</Alert>
      ) : isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-80 rounded-xl" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Award}
          title="No certificates yet"
          description="Add the doctor's registration, training and CPD certificates. PDFs are turned into pictures as you upload them."
          action={mayManage ? <Button leadingIcon={Plus} onClick={() => setForm({})}>New certificate</Button> : null}
        />
      ) : (
        <ol className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((row, index) => (
            <li key={row.uuid} className="border-clinic-line flex flex-col overflow-hidden rounded-xl border bg-white">
              <div className="bg-clinic-canvas relative flex h-64 items-center justify-center p-3">
                {row.image_url ? (
                  <img src={row.image_url} alt={row.title} loading="lazy" className="h-full w-full object-contain" />
                ) : (
                  <Award className="text-primary/30" size={40} />
                )}
                <span className="bg-primary absolute top-2 left-2 flex h-7 min-w-7 items-center justify-center rounded-full px-2 text-xs font-bold text-white">{index + 1}</span>
                {!row.show_on_website && (
                  <Badge className="absolute top-2 right-2" variant="default">
                    <EyeOff size={12} className="mr-1 inline" /> Hidden
                  </Badge>
                )}
              </div>
              <div className="flex flex-1 flex-col gap-1 p-4">
                <p className="font-semibold text-gray-900">{row.title}</p>
                <p className="text-xs text-gray-500">{[row.issuer, row.issued_year, row.staff?.name].filter(Boolean).join(' · ') || '—'}</p>
                {mayManage && (
                  <div className="mt-auto flex items-center gap-1 pt-3">
                    <IconAction icon={ArrowUp} label={`Move "${row.title}" up`} disabled={index === 0 || Boolean(moving)} onClick={() => move(index, -1)} />
                    <IconAction icon={ArrowDown} label={`Move "${row.title}" down`} disabled={index === rows.length - 1 || Boolean(moving)} onClick={() => move(index, 1)} />
                    <span className="flex-1" />
                    <IconAction icon={Pencil} label={`Edit "${row.title}"`} onClick={() => setForm({ record: row })} />
                    {isAdmin && <IconAction icon={Trash2} label={`Delete "${row.title}"`} danger onClick={() => setToDelete(row)} />}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}

      <ClinicFormDrawer config={config} record={form?.record} isOpen={Boolean(form)} onClose={() => setForm(null)} />
      <Modal
        isOpen={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        title="Delete this certificate?"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setToDelete(null)}>
              Keep it
            </Button>
            <Button variant="danger" isLoading={remove.isPending} onClick={runDelete}>
              Delete
            </Button>
          </div>
        }
      >
        <p className="text-sm text-gray-600">
          &ldquo;{toDelete?.title}&rdquo; will be removed from the website. To take it off the website but keep it here, edit it and untick &ldquo;Show on the website&rdquo;.
        </p>
      </Modal>
    </div>
  )
}

function IconAction({ icon: Icon, label, onClick, disabled, danger }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={`rounded-md p-2 transition-colors disabled:cursor-not-allowed disabled:opacity-30 ${danger ? 'text-gray-500 hover:bg-red-50 hover:text-red-600' : 'text-gray-500 hover:bg-gray-100 hover:text-gray-800'}`}
    >
      <Icon size={17} />
    </button>
  )
}
