import { SITE_CONFIG } from '@/config/site'

/**
 * BreadcrumbList structured data for a page. Google uses this to show
 * breadcrumb trails in search results instead of the raw URL.
 * @param {{ name: string, path: string }[]} items in navigation order, e.g. [{name: 'Home', path: '/'}, {name: 'About', path: '/about'}]
 */
export function BreadcrumbJsonLd({ items }) {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: `${SITE_CONFIG.url}${item.path}`,
    })),
  }

  return (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />
  )
}
