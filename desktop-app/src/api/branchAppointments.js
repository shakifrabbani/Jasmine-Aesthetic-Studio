/** Read the entire day's book from the branch-required POS endpoint. */
export async function loadBranchAppointments(get, branchUuid, params = {}, { signal } = {}) {
  if (!branchUuid) throw new Error('A branch session is required to load appointments.')

  const rows = new Map()
  let page = 1
  let lastPage = 1
  do {
    signal?.throwIfAborted()
    const response = await get('/pos/appointments', {
      signal,
      headers: { 'X-Branch': branchUuid },
      params: { ...params, per_page: 100, sort_by: 'scheduled_at', sort_dir: 'asc', page },
    })
    signal?.throwIfAborted()
    const result = response.data
    // The server enforces ownership. Also refuse unexpected data before it
    // reaches the till, including a missing branch on a malformed response.
    if (!Array.isArray(result.data) || result.data.some((row) => row.branch?.uuid !== branchUuid)) {
      throw new Error('The appointment response does not match this branch. Please sign in again.')
    }
    for (const row of result.data) rows.set(row.uuid, row)
    lastPage = Number(result.meta?.last_page ?? 1)
    page += 1
  } while (page <= lastPage)
  return [...rows.values()]
}
