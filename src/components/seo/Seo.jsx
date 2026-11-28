import { useEffect } from 'react'
import { SITE_CONFIG } from '@/config/site'
import { STUDIO_BASE } from '@/constants/routes'
import { useSeoSettings } from '@/providers/SeoSettingsContext'

/**
 * Per-page SEO tags. Relies on React 19's native support for hoisting
 * <title>/<meta>/<link> rendered anywhere in the tree up into <head> — no
 * react-helmet needed. Tags are tied to this component's mount lifecycle,
 * so route changes (which unmount the previous page) automatically remove
 * the old tags instead of stacking duplicates.
 *
 * Static defaults for non-JS crawlers (social link-preview bots) live in
 * index.html — this only updates things for the live browser tab and
 * JS-executing crawlers (Googlebot) once a route has mounted.
 *
 * The homepage's title and the OG image come from the CMS's global SEO
 * settings (Website CMS admin), falling back to SITE_CONFIG while that
 * loads or if it fails. Every other page is "<page> | <salon name>": the
 * CMS title is a whole sentence written for the homepage, far too long to
 * hang on the end of each page's own title.
 *
 * @param {string} [title] page title, combined with the site name — omit for the homepage
 * @param {string} [description] falls back to the site-wide description
 * @param {string} [path] route path (e.g. '/about') used to build the canonical/OG url
 * @param {boolean} [noindex] true for pages that shouldn't be indexed (404, etc.)
 */
export function Seo({ title, description, path = '', noindex = false }) {
  const { data: seoSettings } = useSeoSettings()

  // index.html's own title/description/OG tags are there for crawlers that
  // never run this. Once this has rendered the route's tags they are
  // duplicates — two titles, two descriptions, and on a 404 an "index" next
  // to the "noindex" — so they go.
  useEffect(() => {
    document.head.querySelectorAll('[data-seo-static]').forEach((tag) => tag.remove())
  }, [])

  const siteName = SITE_CONFIG.fullName
  const homeTitle = seoSettings?.site_title || `${siteName} | Beauty Studio in Depalpur`
  const fullTitle = title ? `${title} | ${siteName}` : homeTitle
  const desc = description || seoSettings?.meta_description || SITE_CONFIG.description
  const url = `${SITE_CONFIG.url}${STUDIO_BASE}${path}`
  const image = seoSettings?.og_image_url || `${SITE_CONFIG.url}/og-image.jpg`

  return (
    <>
      <title>{fullTitle}</title>
      <meta name="description" content={desc} />
      <meta name="robots" content={noindex ? 'noindex, nofollow' : 'index, follow'} />
      {!noindex && <link rel="canonical" href={url} />}

      <meta property="og:type" content="website" />
      <meta property="og:site_name" content={siteName} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={desc} />
      <meta property="og:url" content={url} />
      <meta property="og:image" content={image} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:locale" content={SITE_CONFIG.locale} />

      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={desc} />
      <meta name="twitter:image" content={image} />
    </>
  )
}
