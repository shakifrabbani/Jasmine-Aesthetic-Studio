import { useEffect, useMemo, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ImagePlus, X } from 'lucide-react'
import { Drawer } from '@/components/ui/Drawer'
import { Button, Input, Select, Checkbox } from '@/components/ui'
import { useCreateStaff, useUpdateStaff, useStaffWorkingHours, useSaveStaffWorkingHours } from '@/hooks/useStaff'
import { useCategoriesList } from '@/hooks/useCategories'
import { useToast } from '@/hooks/useToast'
import { applyApiErrors } from '@/utils/applyApiErrors'
import { WEEKDAYS } from '@/constants/weekdays'
import { BranchField } from '@/components/branches/BranchField'
import { useBranchFocus } from '@/hooks/useBranches'

const STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'on_leave', label: 'On Leave' },
]

// The nail bar's roles. Kept as a flat list (not an enum) so an existing
// free-text value from before this became a dropdown still works — see
// knownDesignations below, which adds it as a selectable extra option rather
// than silently dropping it.
const DESIGNATION_OPTIONS = [
  'Senior Nail Technician',
  'Nail Artist',
  'Nail Technician',
  'Gel Specialist',
  'Extension Specialist',
  'Pedicure Specialist',
  'Trainee',
]

// Numeric/time fields stay strings end-to-end — see ServiceFormDrawer's
// schema comment for why (empty-clears-field vs. Zod coercing to 0/undefined).
const staffSchema = z
  .object({
    branch_uuid: z.string(),
    name: z.string().trim().min(1, 'Name is required').max(255),
    email: z.string().trim().email('Enter a valid email').or(z.literal('')),
    phone: z.string().max(32).or(z.literal('')),
    designation: z.string().max(255).or(z.literal('')),
    experience_years: z.string().refine((v) => v === '' || (Number.isInteger(Number(v)) && Number(v) >= 0), 'Enter whole years'),
    salary: z.string().refine((v) => v === '' || (!isNaN(Number(v)) && Number(v) >= 0), 'Enter a valid amount'),
    specialization: z.string().max(255).or(z.literal('')),
    working_hours_start: z.string(),
    working_hours_end: z.string(),
    hired_at: z.string(),
    status: z.enum(['active', 'inactive', 'on_leave']),
    is_featured: z.boolean(),
    display_order: z.string().refine((v) => v === '' || (Number.isInteger(Number(v)) && Number(v) >= 0), 'Enter a whole number'),
  })
  .refine((data) => !data.working_hours_start || !data.working_hours_end || data.working_hours_start < data.working_hours_end, {
    message: 'Must be after the start time',
    path: ['working_hours_end'],
  })

const emptyValues = {
  branch_uuid: '',
  name: '',
  email: '',
  phone: '',
  designation: '',
  experience_years: '',
  salary: '',
  specialization: '',
  working_hours_start: '',
  working_hours_end: '',
  hired_at: '',
  status: 'active',
  is_featured: false,
  display_order: '',
}

function valuesFromStaff(staff) {
  return {
    branch_uuid: staff.branch?.uuid ?? '',
    name: staff.name,
    email: staff.email ?? '',
    phone: staff.phone ?? '',
    designation: staff.designation ?? '',
    experience_years: staff.experience_years !== null ? String(staff.experience_years) : '',
    salary: staff.salary !== null ? String(staff.salary) : '',
    specialization: staff.specialization ?? '',
    working_hours_start: (staff.working_hours_start ?? '').slice(0, 5),
    working_hours_end: (staff.working_hours_end ?? '').slice(0, 5),
    hired_at: staff.hired_at ? staff.hired_at.slice(0, 10) : '',
    status: staff.status,
    is_featured: staff.is_featured ?? false,
    display_order: staff.display_order !== null && staff.display_order !== undefined ? String(staff.display_order) : '',
  }
}

export function StaffFormDrawer({ isOpen, onClose, staff }) {
  const isEditing = Boolean(staff)
  const createStaff = useCreateStaff()
  const updateStaff = useUpdateStaff()
  const toast = useToast()
  const { needsBranchField, hasMultipleBranches } = useBranchFocus()

  // Preserve a pre-existing designation (typed before this became a dropdown)
  // as a selectable option instead of silently dropping it on save.
  const knownDesignations =
    staff?.designation && !DESIGNATION_OPTIONS.includes(staff.designation)
      ? [staff.designation, ...DESIGNATION_OPTIONS]
      : DESIGNATION_OPTIONS
  const designationOptions = [
    { value: '', label: 'Select designation' },
    ...knownDesignations.map((value) => ({ value, label: value })),
  ]

  // The real Categories admin section is what populates Specialization —
  // matching services.category exactly is what lets the website's booking
  // form match a selected service to its specialist (PublicContentService::
  // staff()). Same "preserve a legacy/archived value" fallback as
  // ServiceFormDrawer's own Category field.
  const { data: categoriesPage } = useCategoriesList({ per_page: 100, 'filter[status]': 'published' })
  const specializationOptions = useMemo(() => {
    const names = (categoriesPage?.data ?? []).map((c) => c.name)
    if (staff?.specialization && !names.includes(staff.specialization)) names.unshift(staff.specialization)
    return [{ value: '', label: 'Select specialization' }, ...names.map((n) => ({ value: n, label: n }))]
  }, [categoriesPage, staff])

  const [photoFile, setPhotoFile] = useState(null)
  const [photoPreview, setPhotoPreview] = useState(null)
  const fileInputRef = useRef(null)

  // Which weekdays this person actually works — saved as staff_working_hours
  // rows (via workingDaysMutation below), not on the staff record itself.
  // A staff member with no rows there is invisible to the booking/
  // availability engine on every day, so this can't be left as a follow-up
  // step; it has to be collected right here, alongside the hours.
  const [workingDays, setWorkingDays] = useState([])
  const { data: existingHours } = useStaffWorkingHours(staff?.uuid, isOpen && isEditing)
  const workingHoursMutation = useSaveStaffWorkingHours()

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm({ resolver: zodResolver(staffSchema), defaultValues: emptyValues })

  useEffect(() => {
    if (!isOpen) return
    reset(staff ? valuesFromStaff(staff) : emptyValues)
    setPhotoFile(null)
    setPhotoPreview(staff?.photo_url ?? null)
    if (!isEditing) setWorkingDays([])
  }, [isOpen, staff, isEditing, reset])

  useEffect(() => {
    if (!isOpen || !isEditing) return
    setWorkingDays((existingHours ?? []).filter((row) => row.is_available).map((row) => row.day_of_week))
  }, [isOpen, isEditing, existingHours])

  const toggleWorkingDay = (day) =>
    setWorkingDays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]))

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setPhotoFile(file)
    setPhotoPreview(URL.createObjectURL(file))
  }

  const clearPhoto = () => {
    setPhotoFile(null)
    setPhotoPreview(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const isPending = createStaff.isPending || updateStaff.isPending || workingHoursMutation.isPending

  // Applies the same start/end time to every checked day, same convention
  // as StaffDetailDrawer's Working Hours section — one shared shift, not a
  // per-day form. Fires after the staff record itself is saved, since a
  // brand-new staff member's uuid doesn't exist until that create resolves.
  const saveWorkingDays = (uuid, values) => {
    if (workingDays.length === 0 && !isEditing) return
    const hours = workingDays.map((day) => ({
      day_of_week: day,
      start_time: values.working_hours_start,
      end_time: values.working_hours_end,
      break_start: null,
      break_end: null,
      is_available: true,
    }))
    workingHoursMutation.mutate(
      { uuid, hours },
      { onError: () => toast.error('Staff saved, but working days failed', 'Set a start and end time, then try again from the schedule icon in the staff list.') },
    )
  }

  const onSubmit = (values) => {
    if (workingDays.length > 0 && (!values.working_hours_start || !values.working_hours_end)) {
      setError('working_hours_start', { message: 'Required when working days are selected' })
      return
    }

    if (!isEditing && needsBranchField && !values.branch_uuid) {
      setError('branch_uuid', { message: 'Choose which branch this team member works at' })
      return
    }

    // branch_uuid only when it means something: a new member while viewing
    // "All branches", or a Super Admin moving someone to another branch.
    const { branch_uuid: branchUuid, ...rest } = values
    const sendsBranch = isEditing ? hasMultipleBranches && branchUuid && branchUuid !== staff.branch?.uuid : needsBranchField
    const fields = sendsBranch ? { ...rest, branch_uuid: branchUuid } : rest
    const payload = photoFile ? { ...fields, photo: photoFile } : fields
    const onError = (error) => {
      const message = applyApiErrors(error, setError)
      if (message) toast.error(isEditing ? 'Update failed' : 'Create failed', message)
    }

    if (isEditing) {
      updateStaff.mutate(
        { uuid: staff.uuid, values: payload },
        {
          onSuccess: () => {
            saveWorkingDays(staff.uuid, values)
            toast.success('Staff member updated', `"${values.name}" has been saved.`)
            onClose()
          },
          onError,
        },
      )
    } else {
      createStaff.mutate(payload, {
        onSuccess: (created) => {
          saveWorkingDays(created.uuid, values)
          toast.success('Staff member added', `"${values.name}" has been added.`)
          onClose()
        },
        onError,
      })
    }
  }

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Staff Member' : 'New Staff Member'}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit(onSubmit)} isLoading={isPending}>
            {isEditing ? 'Save changes' : 'Add staff member'}
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Photo</label>
          <div className="flex items-center gap-4">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-dashed border-gray-300 bg-gray-50">
              {photoPreview ? (
                <img src={photoPreview} alt="" className="h-full w-full object-cover" />
              ) : (
                <ImagePlus size={22} className="text-gray-300" />
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="text-xs text-gray-500 file:mr-2 file:rounded-md file:border-0 file:bg-gray-100 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-gray-700 hover:file:bg-gray-200"
              />
              {photoPreview && (
                <button type="button" onClick={clearPhoto} className="flex w-fit items-center gap-1 text-xs text-red-600 hover:underline">
                  <X size={12} /> Remove photo
                </button>
              )}
            </div>
          </div>
        </div>

        <BranchField
          alwaysShow={isEditing && hasMultipleBranches}
          helperText={isEditing ? 'Moving someone keeps their past appointments at the old branch.' : undefined}
          error={errors.branch_uuid?.message}
          {...register('branch_uuid')}
        />

        <Input label="Name" error={errors.name?.message} {...register('name')} />

        <div className="grid grid-cols-2 gap-4">
          <Input label="Email" type="email" error={errors.email?.message} {...register('email')} />
          <Input label="Phone" error={errors.phone?.message} {...register('phone')} />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Select label="Designation" options={designationOptions} error={errors.designation?.message} {...register('designation')} />
          <Input label="Experience (years)" type="number" min="0" error={errors.experience_years?.message} {...register('experience_years')} />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Input label="Salary (PKR)" type="number" step="0.01" min="0" error={errors.salary?.message} {...register('salary')} />
          <Input label="Hired on" type="date" error={errors.hired_at?.message} {...register('hired_at')} />
        </div>

        <Select
          label="Specialization"
          options={specializationOptions}
          helperText={specializationOptions.length <= 1 ? 'Add one under Categories first.' : 'Which service category this artist is booked for on the website.'}
          error={errors.specialization?.message}
          {...register('specialization')}
        />

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Working days</label>
          <div className="flex flex-wrap gap-1.5">
            {WEEKDAYS.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                onClick={() => toggleWorkingDay(value)}
                aria-pressed={workingDays.includes(value)}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                  workingDays.includes(value)
                    ? 'border-primary bg-primary text-white'
                    : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                }`}
              >
                {label.slice(0, 3)}
              </button>
            ))}
          </div>
          <p className="mt-1 text-xs text-gray-500">
            {workingDays.length === 0
              ? "Not booked on any day until at least one is picked — the hours below apply to every day checked."
              : 'The hours below apply to every day checked.'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Input label="Working hours — start" type="time" error={errors.working_hours_start?.message} {...register('working_hours_start')} />
          <Input label="Working hours — end" type="time" error={errors.working_hours_end?.message} {...register('working_hours_end')} />
        </div>

        <Select label="Status" options={STATUS_OPTIONS} {...register('status')} />

        <div className="grid grid-cols-2 gap-4">
          <Input
            label="Homepage Display Order"
            type="number"
            min="0"
            helperText="Lower shows first in the Team section"
            error={errors.display_order?.message}
            {...register('display_order')}
          />
          <div className="flex items-end pb-2.5">
            <Checkbox label="Featured on homepage" {...register('is_featured')} />
          </div>
        </div>
      </form>
    </Drawer>
  )
}
