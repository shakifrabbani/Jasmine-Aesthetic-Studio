import manifest from '@/assets/optimized/manifest.json'

// Vite gives every derivative a content hash; changed images cannot reuse stale CDN files.
const files = import.meta.glob('../assets/optimized/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
})
const images = new Map()
for (const [key, entry] of Object.entries(manifest)) {
  const variants = entry.variants.map((variant) => ({
    ...variant,
    url: files[`../assets/optimized/${variant.file}`],
  }))
  images.set(key, variants)
  if (entry.original) images.set(entry.original, variants)
  for (const variant of variants) images.set(variant.url, variants)
}

export const CARD_SIZES =
  '(min-width: 1280px) 288px, (min-width: 1024px) 23vw, (min-width: 640px) 46vw, 90vw'
export const HERO_SIZES = '(min-width: 1024px) 368px, (min-width: 768px) 256px, 192px'
export const GATEWAY_SIZES = '(min-width: 1360px) 616px, (min-width: 768px) 46vw, 90vw'

/** Only known source URLs get derivatives. New admin uploads always retain their own image. */
export function responsiveImage(source, sizes = CARD_SIZES) {
  let variants = images.get(source)
  if (!variants && source) {
    try {
      variants = images.get(new URL(source, 'https://jasmineskinclinic.com').pathname)
    } catch {
      /* Preserve unknown URLs. */
    }
  }
  if (!variants) return { src: source, decoding: 'async' }
  const largest = variants.at(-1)
  return {
    src: variants[0].url,
    srcSet: variants.map(({ url, width }) => `${url} ${width}w`).join(', '),
    sizes,
    width: largest.width,
    height: largest.height,
    decoding: 'async',
  }
}
