import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { X, ChevronLeft, ChevronRight } from 'lucide-react'

/**
 * Full-screen image viewer with keyboard (Esc/Arrow) and click navigation.
 * Portal-rendered like Modal, but deliberately chromeless (no card padding)
 * since the content here is a single large image, not a content panel.
 *
 * @param {{uuid:string, image_url:string, alt_text?:string, title?:string}[]} images
 * @param {number|null} activeIndex null = closed
 * @param {() => void} onClose
 * @param {() => void} onNext
 * @param {() => void} onPrev
 */
export function GalleryLightbox({ images, activeIndex, onClose, onNext, onPrev }) {
  const isOpen = activeIndex !== null
  const image = isOpen ? images[activeIndex] : null

  useEffect(() => {
    if (!isOpen) return undefined

    document.body.style.overflow = 'hidden'

    function handleKeyDown(event) {
      if (event.key === 'Escape') onClose()
      if (event.key === 'ArrowRight') onNext()
      if (event.key === 'ArrowLeft') onPrev()
    }
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.body.style.overflow = ''
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, onClose, onNext, onPrev])

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-300 flex items-center justify-center bg-black/90 p-4"
          onClick={onClose}
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute top-6 right-6 text-white/80 transition-colors hover:text-white"
          >
            <X size={28} />
          </button>

          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation()
              onPrev()
            }}
            aria-label="Previous image"
            className="absolute top-1/2 left-4 -translate-y-1/2 text-white/70 transition-colors hover:text-white sm:left-8"
          >
            <ChevronLeft size={32} />
          </button>

          <motion.img
            key={image.uuid}
            src={image.image_url}
            alt={image.alt_text || image.title || ''}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.2 }}
            onClick={(event) => event.stopPropagation()}
            className="max-h-[85vh] max-w-[90vw] rounded-lg object-contain shadow-2xl"
          />

          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation()
              onNext()
            }}
            aria-label="Next image"
            className="absolute top-1/2 right-4 -translate-y-1/2 text-white/70 transition-colors hover:text-white sm:right-8"
          >
            <ChevronRight size={32} />
          </button>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
