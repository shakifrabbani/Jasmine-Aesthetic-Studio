import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createLatestRequest } from '../lib/latestRequest'

const empty = { data: null, error: null, isLoading: true }

/** Preserve rows during refreshes, but never across branch/date changes. */
export function usePolling(load, deps = [], intervalMs = 0) {
  const key = JSON.stringify(deps)
  const [state, setState] = useState({ key, ...empty })
  const loadRef = useRef(load)
  // The latest loader, kept after each render commits; layout effects run before the effect below uses it.
  useLayoutEffect(() => {
    loadRef.current = load
  })
  // A fresh request per key (branch, date…), so an answer for the previous key is never shown.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const request = useMemo(() => createLatestRequest(), [key])

  const run = useCallback(async (background = false) => {
    if (!background) setState((prev) => ({ ...(prev.key === key ? prev : empty), key, isLoading: true, error: null }))
    await request.run(
      (options) => loadRef.current(options),
      (data) => setState({ key, data, error: null, isLoading: false }),
      (error) => setState((prev) => ({ ...(prev.key === key ? prev : empty), key, error, isLoading: false })),
    )
  }, [key, request])

  useEffect(() => {
    run(false)
    const id = intervalMs ? setInterval(() => run(true), intervalMs) : null
    return () => {
      clearInterval(id)
      request.cancel()
    }
  }, [intervalMs, run, request])

  const reload = useCallback(() => run(false), [run])
  return { ...(state.key === key ? state : empty), reload }
}
