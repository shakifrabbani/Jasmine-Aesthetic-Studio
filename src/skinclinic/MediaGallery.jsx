import { responsiveImage } from '@/utils/responsiveImage'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useInView } from 'framer-motion'
import { ChevronLeft, ChevronRight, Play, X } from 'lucide-react'
import { cn } from '@/utils/cn'
import { Reveal } from './Reveal'

/**
 * The clinic's photos and videos, in the order set in the admin panel. Square
 * tiles; a video shows its still with a play button. A tap opens it large (a
 * video plays there, with its controls); arrows or ← → step through, Esc closes.
 */
export function MediaGallery({ items }) {
  const [open, setOpen] = useState(null)
  const close = useCallback(() => setOpen(null), [])
  const step = useCallback((by) => setOpen((i) => (i === null ? null : (i + by + items.length) % items.length)), [items.length])

  return (
    <>
      <ul className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
        {items.map((item, index) => (
          <Reveal as="li" key={item.uuid} index={index % 8} className="min-w-0">
            <button
              type="button"
              onClick={() => setOpen(index)}
              aria-label={`${item.kind === 'video' ? 'Play' : 'View'} ${item.title || (item.kind === 'video' ? 'video' : 'photo')}`}
              className="group focus-visible:ring-clinic-gold relative block aspect-square w-full overflow-hidden rounded-md bg-[#2a0a0e] shadow-[0_2px_14px_rgba(69,8,15,0.08)] outline-none focus-visible:ring-2"
            >
              <Thumbnail item={item} />
              {item.kind === 'video' && (
                <span className="absolute inset-0 flex items-center justify-center">
                  <span className="text-clinic-brand flex h-14 w-14 items-center justify-center rounded-full bg-white/90 shadow-lg transition-transform duration-300 group-hover:scale-110">
                    <Play size={22} className="ml-1" fill="currentColor" />
                  </span>
                </span>
              )}
              {item.title && (
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-3 pt-8 pb-2.5 text-left text-sm font-medium text-white">
                  <span className="line-clamp-2">{item.title}</span>
                </span>
              )}
            </button>
          </Reveal>
        ))}
      </ul>
      <AnimatePresence>{open !== null && items[open] && <Lightbox item={items[open]} count={items.length} position={open} onClose={close} onStep={step} />}</AnimatePresence>
    </>
  )
}

function Thumbnail({ item }) {
  const cls = 'h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]'
  if (item.kind !== 'video') return <img {...responsiveImage(item.media_url)} alt={item.title ?? ''} loading="lazy" className={cls} />
  if (item.poster_url) return <img {...responsiveImage(item.poster_url)} alt={item.title ?? ''} loading="lazy" className={cls} />
  // No still (the browser that uploaded it could not read the video): its own frame, half a second in.
  return <VideoThumbnail src={item.media_url} className={cls} />
}

function VideoThumbnail({ src, className }) {
  const ref = useRef(null)
  const nearby = useInView(ref, { once: true, margin: '400px' })
  return <video ref={ref} src={nearby ? `${src}#t=0.5` : undefined} muted playsInline preload={nearby ? 'metadata' : 'none'} className={className} />
}

function Lightbox({ item, count, position, onClose, onStep }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') onStep(1)
      if (e.key === 'ArrowLeft') onStep(-1)
    }
    document.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
    }
  }, [onClose, onStep])

  const arrow = 'absolute top-1/2 z-10 -translate-y-1/2 rounded-full bg-white/10 p-2.5 text-white transition-colors hover:bg-white/25'
  const media = 'max-h-[78vh] w-auto max-w-full rounded-sm shadow-2xl'
  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={item.title || (item.kind === 'video' ? 'Video' : 'Photo')}
      data-on-dark
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-[#1c0609]/92 p-4 backdrop-blur-sm sm:p-8"
      onClick={onClose}
    >
      <button type="button" onClick={onClose} aria-label="Close" className="absolute top-4 right-4 z-10 rounded-full bg-white/10 p-2.5 text-white hover:bg-white/25">
        <X size={20} />
      </button>
      <motion.figure
        key={item.uuid}
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.25 }}
        className="flex max-h-full w-full max-w-5xl flex-col items-center"
        onClick={(e) => e.stopPropagation()}
      >
        {item.kind === 'video' ? (
          // The clinic's own clips, uploaded from a phone: there is no caption file to attach.
          // eslint-disable-next-line jsx-a11y/media-has-caption
          <video src={item.media_url} poster={item.poster_url ?? undefined} controls autoPlay playsInline className={cn(media, 'bg-black')} />
        ) : (
          <img src={item.media_url} alt={item.title ?? ''} decoding="async" className={cn(media, 'object-contain')} />
        )}
        {(item.title || count > 1) && (
          <figcaption className="mt-4 text-center text-white">
            {item.title && <span className="font-display text-clinic-gold block text-xl font-semibold tracking-[0.04em]">{item.title}</span>}
            {count > 1 && <span className="mt-2 block text-xs text-white/50">{position + 1} / {count}</span>}
          </figcaption>
        )}
      </motion.figure>
      {count > 1 && (
        <>
          <button type="button" aria-label="Previous" className={cn(arrow, 'left-3 sm:left-6')} onClick={(e) => (e.stopPropagation(), onStep(-1))}>
            <ChevronLeft size={22} />
          </button>
          <button type="button" aria-label="Next" className={cn(arrow, 'right-3 sm:right-6')} onClick={(e) => (e.stopPropagation(), onStep(1))}>
            <ChevronRight size={22} />
          </button>
        </>
      )}
    </motion.div>
  )
}
