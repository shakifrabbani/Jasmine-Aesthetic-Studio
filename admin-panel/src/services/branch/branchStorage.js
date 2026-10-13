// Explicit branch drill-down lasts only for this page session. A new session
// starts with all branches, rather than silently restoring an old city filter.
let selectedBranch = null
export const branchStorage = {
  get: () => selectedBranch,
  set: (uuid) => { selectedBranch = uuid || null },
}
