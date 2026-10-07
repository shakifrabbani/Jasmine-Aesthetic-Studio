import { useEffect, useState } from 'react'

/**
 * Minimal data-fetching hook for the public API — no cache/refetch-on-focus
 * (this site has no query-client), just loading/data/error state for a
 * fetch function that re-resolves whenever `deps` changes.
 * @example const { data, isLoading, error } = useFetch(() => publicApi.services(), [])
 */
export function useFetch(fetchFn, deps = []) {
  const [state, setState] = useState({ data: null, isLoading: true, error: null })

  useEffect(() => {
    let cancelled = false

    fetchFn()
      .then((data) => {
        if (!cancelled) setState({ data, isLoading: false, error: null })
      })
      .catch((error) => {
        if (!cancelled) setState({ data: null, isLoading: false, error })
      })

    return () => {
      cancelled = true
    }
    // fetchFn is intentionally excluded — callers pass a fresh arrow each
    // render, and `deps` is the explicit re-fetch trigger instead.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  return state
}
