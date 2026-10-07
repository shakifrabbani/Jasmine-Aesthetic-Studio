import { forwardRef } from 'react'
import { Select } from '@/components/ui'
import { useBranchFocus } from '@/hooks/useBranches'

/**
 * "Which branch does this belong to?" for create forms (staff, appointments,
 * invoices, expenses). Renders nothing while the Super Admin has one branch
 * focused in the switcher — the API files the record under that branch — or
 * while the business only has one branch. Register it like any input:
 *
 *   <BranchField error={errors.branch_uuid?.message} {...register('branch_uuid')} />
 *
 * `alwaysShow` keeps it visible regardless (e.g. moving a staff member to
 * another branch from their edit form).
 */
export const BranchField = forwardRef(function BranchField({ alwaysShow = false, label = 'Branch', helperText, ...props }, ref) {
  const { needsBranchField, branchSelectOptions, selectedBranch, hasMultipleBranches } = useBranchFocus()

  if (!alwaysShow && !needsBranchField) {
    return selectedBranch && hasMultipleBranches ? (
      <p className="rounded-lg bg-primary-tint px-3 py-2 text-xs text-primary-text">
        Will be added to <strong>{selectedBranch.name}</strong> (the branch selected in the top bar).
      </p>
    ) : null
  }

  return (
    <Select
      ref={ref}
      label={label}
      placeholder="Select a branch…"
      options={branchSelectOptions}
      helperText={helperText}
      {...props}
    />
  )
})
