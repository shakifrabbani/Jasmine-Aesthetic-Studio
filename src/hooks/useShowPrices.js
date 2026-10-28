import { useEffect, useState } from 'react'
import { publicApi } from '@/services/api/public'

/**
 * Whether the website may show the price of a service or deal. The Super Admin
 * decides (Website Settings → "Prices on the website"); every site shows its
 * prices until it is turned off.
 *
 * Many components ask (every service card, every row of the price list, the
 * booking form…), so they share ONE settings request and one answer, refreshed
 * at most once a minute. Until the answer is known — and if it can't be fetched
 * — prices stay hidden: a price must never flash up on a site that has chosen
 * not to show them.
 */
const REFRESH_MS = 60_000

let pending = null
let fetchedAt = 0
let known = null // the last answer, so a component mounting later starts with it

function load() {
  if (!pending || Date.now() - fetchedAt > REFRESH_MS) {
    fetchedAt = Date.now()
    pending = publicApi
      .settings()
      .then((settings) => {
        known = settings?.show_service_prices !== false
        return known
      })
      .catch(() => {
        fetchedAt = 0 // try again next time rather than staying hidden for a minute
        return known ?? false
      })
  }
  return pending
}

export function useShowPrices() {
  const [show, setShow] = useState(known ?? false)

  useEffect(() => {
    let cancelled = false
    load().then((value) => {
      if (!cancelled) setShow(value)
    })
    return () => {
      cancelled = true
    }
  }, [])

  return show
}
