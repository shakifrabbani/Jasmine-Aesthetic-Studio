import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

/**
 * React Router's <Link> updates the URL hash via history.pushState, which
 * — unlike a real browser navigation or a plain <a href="#id"> — does NOT
 * trigger the browser's native "scroll to matching element" behavior. This
 * fixes that for every /#id link across the site (nav search, mega menu,
 * footer), not just one. Mount once, high in the tree, inside the Router.
 */
export function useScrollToHash() {
  const { hash } = useLocation()

  useEffect(() => {
    if (!hash) return

    const element = document.getElementById(hash.slice(1))
    element?.scrollIntoView({ behavior: 'smooth' })
  }, [hash])
}
