import manicureImg from '@/assets/images/nails/manicure.webp'
import pedicureImg from '@/assets/images/nails/pedicure.webp'
import gelImg from '@/assets/images/nails/gel.webp'
import extensionsImg from '@/assets/images/nails/extensions.webp'
import artImg from '@/assets/images/nails/art.webp'
import careImg from '@/assets/images/nails/care.webp'
import promoImg from '@/assets/images/nails/promo.webp'

// Brand illustrations stand in for services the admin hasn't uploaded a
// photo for — matched on the category (see PriceGuideServicesSeeder) so a
// new service added under an existing category picks up the right art.
const CATEGORY_ART = {
  Manicures: manicureImg,
  Pedicures: pedicureImg,
  'Gel Polish': gelImg,
  'Nail Extensions': extensionsImg,
  'Nail Art': artImg,
  'Nail Care & Add-ons': careImg,
  'Deals & Packages': promoImg,
}

// Seeded packages (DealsPackagesSeeder) get art that matches what's inside.
const DEAL_ART = {
  'Classic Mani-Pedi Combo': manicureImg,
  'Gel Mani-Pedi Combo': gelImg,
  'Bridal Nail Package': promoImg,
  "Girls' Day Out (for 2)": artImg,
}

/**
 * The image to show for a service card: the admin's uploaded photo if any,
 * else a nail illustration for its package or category, else the generic
 * manicure art — never an empty box.
 * @param {{name?:string, category?:string, image_url?:string}} service
 */
export function serviceArt(service) {
  return service.image_url || DEAL_ART[service.name] || CATEGORY_ART[service.category] || manicureImg
}
