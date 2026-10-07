import { ROUTES } from '@/constants/routes'
import manicureImg from '@/assets/images/nails/manicure.webp'
import promoImg from '@/assets/images/nails/promo.webp'
import artImg from '@/assets/images/nails/art.webp'

/**
 * Content for the Navbar's "Services" mega menu — a category picker, each
 * with its own preview image (swapped in as that category is hovered).
 */
export const SERVICES_MEGA_MENU = {
  categories: [
    {
      label: 'Services',
      to: ROUTES.SERVICES,
      image: { src: manicureImg, alt: 'Nail services at Trending Nail Bar' },
    },
    {
      label: 'Deals & Packages',
      to: ROUTES.DEALS,
      image: { src: promoImg, alt: 'Nail deals and packages at Trending Nail Bar' },
    },
    {
      label: 'Academy',
      to: ROUTES.EDUCATION,
      image: { src: artImg, alt: 'The Trending Nail Bar Academy' },
    },
  ],
}
