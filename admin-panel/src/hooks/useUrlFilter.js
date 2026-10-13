import { useSearchParams } from 'react-router-dom'

// URL-backed filters support dashboard links, refresh and browser Back/Forward.
export function useUrlFilter(key) {
  const [params, setParams] = useSearchParams()
  return [params.get(key) ?? '', (value) => setParams((current) => {
    const next = new URLSearchParams(current)
    if (value) next.set(key, value)
    else next.delete(key)
    return next
  }, { replace: true })]
}
