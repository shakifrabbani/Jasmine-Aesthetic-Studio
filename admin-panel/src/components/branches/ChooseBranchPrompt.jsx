import { Card, Select } from '@/components/ui'
import { useBranchFocus, useOpenBranch } from '@/hooks/useBranches'

/**
 * For Super Admin pages that work on one branch at a time (branch menu,
 * branch details) while the topbar is on "All branches": pick one here and
 * the whole panel focuses on it, exactly like the topbar switcher.
 */
export function ChooseBranchPrompt({ title, description }) {
  const { branches } = useBranchFocus()
  const openBranch = useOpenBranch()

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold text-gray-900">{title}</h1>
      <Card>
        <Card.Body className="space-y-4">
          <p className="text-sm text-gray-600">{description}</p>
          <Select
            className="max-w-xs"
            placeholder="Select a branch…"
            options={branches.map((b) => ({ value: b.uuid, label: b.name }))}
            value=""
            onChange={(e) => e.target.value && openBranch(e.target.value, { goToDashboard: false })}
          />
        </Card.Body>
      </Card>
    </div>
  )
}
