import { useState } from 'react'
import { ImageOff, Lock, Plus, Trash2 } from 'lucide-react'
import { Alert, Button, EmptyState, Modal, Pagination, SearchBar, Select, Skeleton } from '@/components/ui'
import { StatusBadge } from '@/components/clinic/ClinicCells'
import { ClinicFormDrawer } from '@/components/clinic/ClinicForm'
import { ClinicPageHeader } from '@/pages/clinic/ClinicResourcePage'
import { useClinicAccess, useClinicList, useClinicMutation, useClinicPhoto, useDebounced } from '@/hooks/useClinic'
import { useToast } from '@/hooks/useToast'
import { clinicApi } from '@/services/api/clinic'
import { CLINIC_RESOURCES } from '@/constants/clinic'
import { formatDate } from '@/utils/format'

export function PhotoTile({ photo, onDelete }) {
  const { url, isError } = useClinicPhoto(photo.uuid)
  return (
    <figure className="group overflow-hidden rounded-xl border border-clinic-line bg-white">
      <div className="relative aspect-square bg-primary-tint">
        {url ? <img src={url} alt={`${photo.stage} photo`} className="h-full w-full object-cover" /> : <span className="flex h-full items-center justify-center text-primary/40">{isError ? <ImageOff size={26} /> : <Skeleton className="h-full w-full" />}</span>}
        <span className="absolute top-2 left-2"><StatusBadge status={photo.stage} /></span>
        {onDelete && <button type="button" aria-label="Delete photo" onClick={() => onDelete(photo)} className="absolute top-2 right-2 rounded-full bg-white/90 p-1.5 text-red-600 shadow hover:bg-white"><Trash2 size={14} /></button>}
      </div>
      <figcaption className="p-3 text-xs text-gray-500">
        <span className="block truncate text-sm font-medium text-gray-900">{photo.patient?.name}</span>
        {[photo.treatment?.name, formatDate(photo.taken_on)].filter(Boolean).join(' · ')}
      </figcaption>
    </figure>
  )
}

export function ClinicGalleryPage() {
  const toast = useToast()
  const { can, isAdmin } = useClinicAccess()
  const [page, setPage] = useState(1)
  const [term, setTerm] = useState('')
  const [stage, setStage] = useState('')
  const [adding, setAdding] = useState(false)
  const [toDelete, setToDelete] = useState(null)
  const search = useDebounced(term)
  const { data, isLoading, isError } = useClinicList('photos', { page, per_page: 12, search: search || undefined, 'filter[stage]': stage || undefined })
  const remove = useClinicMutation((uuid) => clinicApi.destroy('photos', uuid))
  const rows = data?.data ?? []

  return (
    <div className="space-y-4">
      <ClinicPageHeader title="Before & After Gallery" hint={<span className="inline-flex items-center gap-1.5"><Lock size={13} /> Patient photos are private: clinical staff only, never on the website.</span>}>
        {can('photos', 'manage') && <Button leadingIcon={Plus} onClick={() => setAdding(true)}>New photo</Button>}
      </ClinicPageHeader>
      <div className="flex flex-col gap-3 sm:flex-row">
        <SearchBar value={term} onChange={(v) => { setTerm(v); setPage(1) }} placeholder="Search patient…" className="sm:w-72" />
        <Select aria-label="Before or after" className="sm:w-44" value={stage} onChange={(e) => { setStage(e.target.value); setPage(1) }} options={[{ value: '', label: 'Before & after' }, { value: 'before', label: 'Before' }, { value: 'after', label: 'After' }]} />
      </div>
      {isError ? <Alert variant="danger">The photos could not be loaded.</Alert> : isLoading ? <Skeleton className="h-64 rounded-xl" /> : rows.length === 0 ? <EmptyState title="No photos yet" /> : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">{rows.map((p) => <PhotoTile key={p.uuid} photo={p} onDelete={isAdmin ? setToDelete : undefined} />)}</div>
      )}
      {data?.meta?.last_page > 1 && <Pagination currentPage={data.meta.current_page} totalPages={data.meta.last_page} onPageChange={setPage} />}
      <ClinicFormDrawer config={CLINIC_RESOURCES.photos} isOpen={adding} onClose={() => setAdding(false)} />
      <Modal isOpen={Boolean(toDelete)} onClose={() => setToDelete(null)} title="Delete this photo?" footer={<div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setToDelete(null)}>Keep it</Button><Button variant="danger" isLoading={remove.isPending} onClick={() => remove.mutate(toDelete.uuid, { onSuccess: () => { toast.success('Photo deleted'); setToDelete(null) }, onError: () => toast.error('Not deleted', 'Please try again.') })}>Delete</Button></div>}>
        <p className="text-sm text-gray-600">It will be removed from {toDelete?.patient?.name}&apos;s file.</p>
      </Modal>
    </div>
  )
}
