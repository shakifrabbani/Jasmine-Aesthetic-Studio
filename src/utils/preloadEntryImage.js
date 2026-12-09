import { GATEWAY_SIZES, HERO_SIZES, responsiveImage } from './responsiveImage'

// Start the first visible photo while the route's lazy JavaScript bundle is loading.
export function preloadEntryImage() {
  const path = window.location.pathname.replace(/\/$/, '') || '/'
  const source =
    path === '/'
      ? 'gateway-studio-editorial'
      : path === '/skinclinic'
        ? '/hero/jasmine-clinic-hero.webp'
        : path === '/aestheticstudio'
          ? '/hero/jasmine-hero-1.webp'
          : null
  if (!source) return
  const props = responsiveImage(source, path === '/' ? GATEWAY_SIZES : HERO_SIZES)
  const image = new Image()
  image.fetchPriority = 'high'
  image.sizes = props.sizes
  image.srcset = props.srcSet
  image.src = props.src
}
