import { Dropdown, Skeleton } from '@/components/ui'
import { usePublicStaff } from '@/hooks/usePublicContent'

/**
 * "Choose Your Artist" field on the booking form — defaults to "No
 * preference" and narrows to staff specialized in at least one of the
 * currently selected services' categories once any are picked (still shows
 * everyone before that, since there's nothing to match against yet).
 * Specialization is set per staff member (Staff admin -> Specialization),
 * matched against the real service Categories — see
 * PublicContentService::staff(). Not shown at all once a Deals & Packages
 * item is selected — BookingForm hides this field entirely in that case,
 * since a deal isn't tied to one specialist.
 * Only the chosen branch's artists are listed — staff belong to one branch.
 * @param {string} [branchUuid] the branch being booked
 * @param {boolean} [disabled] no branch chosen yet (multi-branch salons)
 * @param {string[]} serviceUuids currently selected services
 * @param {string} value selected staff uuid, or '' for no preference
 * @param {(uuid: string) => void} onChange
 */
export function StaffPicker({ branchUuid, disabled = false, serviceUuids, value, onChange }) {
  const { data: staff, isLoading } = usePublicStaff({ service: serviceUuids, branch: branchUuid || undefined })

  if (disabled) {
    return (
      <Dropdown aria-label="Choose Your Artist" value="" disabled onChange={() => {}}>
        <option value="">Choose a branch first…</option>
      </Dropdown>
    )
  }

  if (isLoading) return <Skeleton className="h-[50px] w-full rounded-lg" />

  return (
    <Dropdown aria-label="Choose Your Artist" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">No preference — any available artist</option>
      {staff?.map((member) => (
        <option key={member.uuid} value={member.uuid}>
          {member.name}
          {(member.specialization || member.designation) ? ` — ${(member.specialization || member.designation)}` : ''}
        </option>
      ))}
    </Dropdown>
  )
}
