import { useState } from 'react'
import { ArrowDown, ArrowUp, Clapperboard, EyeOff, Film, Image as ImageIcon, Pencil, Play, Plus, Trash2 } from 'lucide-react'
import { Alert, Badge, Button, EmptyState, Modal, Skeleton } from '@/components/ui'
import { ClinicFormDrawer } from '@/components/clinic/ClinicForm'
import { ClinicPageHeader } from '@/pages/clinic/ClinicResourcePage'
import { useClinicAccess, useClinicList, useClinicMutation } from '@/hooks/useClinic'
import { useToast } from '@/hooks/useToast'
import { clinicApi } from '@/services/api/clinic'
import { CLINIC_RESOURCES } from '@/constants/clinic'

const config = CLINIC_RESOURCES['website-gallery']

/**
 * The website gallery as the site shows it: every photo and video, in order.
 * The arrows move one up or down (saved at once), the pencil changes the
 * caption or replaces the file, the bin removes it. One list for both kinds,
 * so the order is always the whole gallery's.
 */
export function ClinicWebsiteGalleryPage() {
  const toast = useToast()
  const { can, isAdmin } = useClinicAccess()
  const [form, setForm] = useState(null)
  const [toDelete, setToDelete] = useState(null)
  const [moving, setMoving] = useState(null)
  const { data, isLoading, isError } = useClinicList(config.resource, { per_page: 100 })
  const reorder = useClinicMutation((uuids) => clinicApi.reorder(config.resource, uuids))
  const remove = useClinicMutation((uuid) => clinicApi.destroy(config.resource, uuid))
  const mayManage = can(config.module, 'manage')
  const rows = moving ?? data?.data ?? []
  const counts = rows.reduce((c, r) => ({ ...c, [r.kind]: (c[r.kind] ?? 0) + 1 }), {})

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
        toast.success('Removed from the gallery')
        setToDelete(null)
      },
      onError: (e) => toast.error('Not deleted', e.response?.data?.message ?? 'Please try again.'),
    })

  return (
    <div className="space-y-4">
      <ClinicPageHeader title={config.title} hint={config.hint}>
        {mayManage && (
          <Button leadingIcon={Plus} onClick={() => setForm({})}>
            Add photo or video
          </Button>
        )}
      </ClinicPageHeader>

      {rows.length > 0 && (
        <p className="text-sm text-gray-500">
          {counts.photo ?? 0} photo{counts.photo === 1 ? '' : 's'} · {counts.video ?? 0} video{counts.video === 1 ? '' : 's'}
        </p>
      )}

      {isError ? (
        <Alert variant="danger">The gallery could not be loaded.</Alert>
      ) : isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-64 rounded-xl" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Clapperboard}
          title="The gallery is empty"
          description="Add photos and videos of the clinic, the team and events. Videos can be up to 100 MB."
          action={mayManage ? <Button leadingIcon={Plus} onClick={() => setForm({})}>Add photo or video</Button> : null}
        />
      ) : (
        <ol className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {rows.map((row, index) => (
            <li key={row.uuid} className="border-clinic-line flex flex-col overflow-hidden rounded-xl border bg-white">
              <div className="relative aspect-square overflow-hidden bg-gray-900">
                {row.kind === 'video' ? (
                  <>
                    <video src={row.media_url} poster={row.poster_url ?? undefined} muted playsInline preload="metadata" className="h-full w-full object-cover" />
                    <span className="absolute inset-0 flex items-center justify-center">
                      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/90 text-primary shadow"><Play size={20} className="ml-0.5" /></span>
                    </span>
                  </>
                ) : (
                  <img src={row.media_url} alt={row.title ?? ''} loading="lazy" className="h-full w-full object-cover" />
                )}
                <span className="bg-primary absolute top-2 left-2 flex h-7 min-w-7 items-center justify-center rounded-full px-2 text-xs font-bold text-white">{index + 1}</span>
                <span className="absolute top-2 right-2 flex gap-1">
                  {!row.show_on_website && (
                    <Badge variant="default">
                      <EyeOff size={12} className="mr-1 inline" /> Hidden
                    </Badge>
                  )}
                  <Badge variant="default">
                    {row.kind === 'video' ? <Film size={12} className="mr-1 inline" /> : <ImageIcon size={12} className="mr-1 inline" />}
                    {row.kind === 'video' ? 'Video' : 'Photo'}
                  </Badge>
                </span>
              </div>
              <div className="flex flex-1 flex-col gap-1 p-3">
                <p className="line-clamp-2 text-sm font-medium text-gray-900">{row.title || <span className="text-gray-400">No caption</span>}</p>
                {mayManage && (
                  <div className="mt-auto flex items-center gap-1 pt-2">
                    <IconAction icon={ArrowUp} label="Move up" disabled={index === 0 || Boolean(moving)} onClick={() => move(index, -1)} />
                    <IconAction icon={ArrowDown} label="Move down" disabled={index === rows.length - 1 || Boolean(moving)} onClick={() => move(index, 1)} />
                    <span className="flex-1" />
                    <IconAction icon={Pencil} label="Edit" onClick={() => setForm({ record: row })} />
                    {isAdmin && <IconAction icon={Trash2} label="Delete" danger onClick={() => setToDelete(row)} />}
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
        title={`Delete this ${toDelete?.kind ?? 'item'}?`}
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
          It will be removed from the website&apos;s gallery. To take it off the website but keep it here, edit it and untick &ldquo;Show on the website&rdquo;.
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
