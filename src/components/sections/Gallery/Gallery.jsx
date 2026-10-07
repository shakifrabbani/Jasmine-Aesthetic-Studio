import { useCallback, useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Container, SectionHeader, Skeleton, EmptyState } from '@/components/ui'
import { GalleryFilter } from './GalleryFilter'
import { GalleryItem } from './GalleryItem'
import { GalleryLightbox } from './GalleryLightbox'
import { usePublicGallery } from '@/hooks/usePublicContent'

/**
 * Premium masonry gallery: category filter (derived from whatever
 * categories actually exist in the CMS, not a fixed list), CSS-columns
 * masonry grid, and a full-screen lightbox scoped to the filtered set.
 */
export function Gallery() {
  const { data: images, isLoading } = usePublicGallery()
  const [activeCategory, setActiveCategory] = useState('all')
  const [lightboxIndex, setLightboxIndex] = useState(null)

  // Memoized so its reference is stable across renders (images ?? [] would
  // otherwise mint a new empty array every render while loading, which
  // defeats the useMemo calls below that depend on it).
  const allImages = useMemo(() => images ?? [], [images])

  const categories = useMemo(() => {
    const unique = [...new Set(allImages.map((image) => image.category).filter(Boolean))]
    return [{ value: 'all', label: 'All' }, ...unique.map((category) => ({ value: category, label: category }))]
  }, [allImages])

  const filteredImages = useMemo(
    () =>
      activeCategory === 'all'
        ? allImages
        : allImages.filter((image) => image.category === activeCategory),
    [allImages, activeCategory],
  )

  const handleCategoryChange = useCallback((category) => {
    setActiveCategory(category)
    setLightboxIndex(null)
  }, [])

  // Stable across renders (doesn't close over `index`) so GalleryItem's
  // React.memo isn't defeated by a new function identity every render —
  // each item just calls it back with its own index.
  const handleItemClick = useCallback((index) => setLightboxIndex(index), [])
  const handleLightboxClose = useCallback(() => setLightboxIndex(null), [])
  const handleLightboxNext = useCallback(
    () => setLightboxIndex((current) => (current + 1) % filteredImages.length),
    [filteredImages.length],
  )
  const handleLightboxPrev = useCallback(
    () =>
      setLightboxIndex((current) => (current - 1 + filteredImages.length) % filteredImages.length),
    [filteredImages.length],
  )

  return (
    <section id="gallery" className="bg-background scroll-mt-24 py-24">
      <Container>
        <SectionHeader
          eyebrow="Gallery"
          title="Our Work Speaks for Itself"
          description="A glimpse into the artistry and craftsmanship behind every visit"
          className="mx-auto mb-10 max-w-xl text-center"
        />

        {isLoading && allImages.length === 0 ? (
          <div className="columns-1 gap-4 sm:columns-2 lg:columns-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="mb-4 h-64 w-full break-inside-avoid" />
            ))}
          </div>
        ) : allImages.length === 0 ? (
          <EmptyState title="Gallery coming soon" description="Photos are being added." />
        ) : (
          <>
            <div className="mb-10 flex justify-center">
              <GalleryFilter categories={categories} active={activeCategory} onChange={handleCategoryChange} />
            </div>

            <div className="columns-1 gap-4 sm:columns-2 lg:columns-3">
              <AnimatePresence>
                {filteredImages.map((image, index) => (
                  <motion.div
                    key={image.uuid}
                    layout
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.3 }}
                    className="mb-4 break-inside-avoid"
                  >
                    <GalleryItem image={image} index={index} onClick={handleItemClick} />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </>
        )}
      </Container>

      <GalleryLightbox
        images={filteredImages}
        activeIndex={lightboxIndex}
        onClose={handleLightboxClose}
        onNext={handleLightboxNext}
        onPrev={handleLightboxPrev}
      />
    </section>
  )
}
