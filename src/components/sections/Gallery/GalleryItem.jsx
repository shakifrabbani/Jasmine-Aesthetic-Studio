import { memo } from 'react'
import { motion } from 'framer-motion'
import { ZoomIn } from 'lucide-react'

/**
 * Single masonry tile. Renders at the image's natural aspect ratio (no
 * fixed height) so the CSS-columns layout in Gallery.jsx produces genuine
 * masonry — that variation only works if tiles aren't all the same shape.
 */
export const GalleryItem = memo(function GalleryItem({ image, index, onClick }) {
  return (
    <motion.button
      type="button"
      onClick={() => onClick(index)}
      whileHover={{ y: -4 }}
      transition={{ duration: 0.2 }}
      className="shadow-soft group relative block w-full overflow-hidden rounded-lg"
    >
      <img
        src={image.image_url}
        alt={image.alt_text || image.title || ''}
        loading="lazy"
        className="h-auto w-full object-cover transition-transform duration-500 group-hover:scale-110"
      />
      <div className="absolute inset-0 flex items-center justify-center bg-black/0 transition-colors duration-300 group-hover:bg-black/40">
        <ZoomIn
          size={28}
          className="text-white opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        />
      </div>
    </motion.button>
  )
})
