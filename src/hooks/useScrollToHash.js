import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

/** How long to wait for the section to appear, and to keep it in place while the page fills in. */
const WAIT_MS = 4000
const SETTLE_MS = 2500

/** The page the previous location was on: a hash link from another page lands on a page still loading. */
let lastPathname = null

/**
 * React Router's <Link> updates the URL hash via history.pushState, which
 * — unlike a real browser navigation or a plain <a href="#id"> — does NOT
 * trigger the browser's native "scroll to matching element" behavior. This
 * fixes that for every /#id link across the site (nav search, mega menu,
 * footer), not just one. Mount once, high in the tree, inside the Router.
 *
 * Coming from another page (About → "Gallery"), the home page is still
 * loading: the section may not exist yet, and the sections above it grow as
 * their content arrives, pushing it down. So it waits for the section, then
 * keeps it at the top while the page settles, until the visitor scrolls.
 */
export function useScrollToHash() {
  const { hash, key, pathname } = useLocation()

  useEffect(() => {
    const arrived = lastPathname !== pathname
    lastPathname = pathname
    if (!hash) return undefined
    const id = decodeURIComponent(hash.slice(1))
    const started = Date.now()
    let frame = 0
    let settle = 0
    let observer = null

    const stop = () => {
      cancelAnimationFrame(frame)
      clearTimeout(settle)
      observer?.disconnect()
      for (const type of ['wheel', 'touchstart', 'keydown']) window.removeEventListener(type, stop)
    }
    for (const type of ['wheel', 'touchstart', 'keydown']) window.addEventListener(type, stop, { passive: true })

    const find = () => {
      const element = document.getElementById(id)
      if (!element) {
        if (Date.now() - started < WAIT_MS) frame = requestAnimationFrame(find)
        else stop()
        return
      }
      // Already on the page: glide there. Just arrived: go straight there and stay while it settles.
      element.scrollIntoView({ behavior: arrived ? 'instant' : 'smooth', block: 'start' })
      if (!arrived) return stop()
      observer = new ResizeObserver(() => element.scrollIntoView({ behavior: 'instant', block: 'start' }))
      observer.observe(document.body)
      settle = setTimeout(stop, SETTLE_MS)
    }
    find()
    return stop
  }, [hash, key, pathname])
}
