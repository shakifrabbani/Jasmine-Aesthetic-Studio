import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Fetches `load()` whenever `deps` change and, optionally, every
 * `intervalMs` while mounted (live till numbers without a refresh button).
 * Background refreshes keep showing the previous data instead of flashing a
 * spinner. Returns `{ data, error, isLoading, reload }`.
 */
export function usePolling(load, deps = [], intervalMs = 0) {
  const [state, setState] = useState({ data: null, error: null, isLoading: true })
  const loadRef = useRef(load)
  loadRef.current = load

  const run = useCallback(async (background = false) => {
    if (!background) setState((prev) => ({ ...prev, isLoading: true, error: null }))
    try {
      const data = await loadRef.current()
      setState({ data, error: null, isLoading: false })
    } catch (error) {
      setState((prev) => ({ ...prev, error, isLoading: false }))
    }
  }, [])

  useEffect(() => {
    run(false)
    if (!intervalMs) return undefined
    const id = setInterval(() => run(true), intervalMs)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, intervalMs, run])

  const reload = useCallback(() => run(true), [run])

  return { ...state, reload }
}
