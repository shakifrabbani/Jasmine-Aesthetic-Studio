import { responsiveImage } from '@/utils/responsiveImage'
import { useCallback, useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Award, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { cn } from '@/utils/cn'
import { Reveal } from './Reveal'

const CAPTION = 'font-display text-clinic-brand text-lg leading-snug font-semibold tracking-[0.04em]'

/**
 * The doctor's registrations and certificates, as the clinic ordered them in
 * the admin panel: each in a gold-framed mat with its caption. A tap opens
 * it full size; arrows (or ← →) step through, Esc closes.
 */
export function CertificateGallery({ certificates }) {
  const [open, setOpen] = useState(null)
  const close = useCallback(() => setOpen(null), [])
  const step = useCallback((by) => setOpen((i) => (i === null ? null : (i + by + certificates.length) % certificates.length)), [certificates.length])

  return (
    <>
      {/* Four across when that fills the rows (4, 8, 12…) or when three would leave one card alone. */}
      <ul className={cn('grid gap-6 sm:grid-cols-2', certificates.length % 4 === 0 || certificates.length % 3 === 1 ? 'lg:grid-cols-4' : 'lg:grid-cols-3')}>
        {certificates.map((c, index) => (
          <Reveal as="li" key={c.uuid} index={index} hoverLift className="min-w-0">
            <button
              type="button"
              onClick={() => setOpen(index)}
              className="group border-clinic-line bg-clinic-card focus-visible:ring-clinic-gold flex h-full w-full flex-col rounded-md border p-4 text-left shadow-[0_2px_14px_rgba(69,8,15,0.06)] transition-shadow outline-none hover:shadow-[0_14px_34px_rgba(69,8,15,0.16)] focus-visible:ring-2"
              aria-label={`View ${c.title}`}
            >
              <span className="ring-clinic-gold/70 flex aspect-[4/3] items-center justify-center overflow-hidden rounded-sm bg-[#faf6ee] p-3 ring-1 ring-inset">
                {c.image_url ? (
                  <img {...responsiveImage(c.image_url)} alt={c.title} loading="lazy" className="h-full w-full object-contain transition-transform duration-500 group-hover:scale-[1.03]" />
                ) : (
                  <Award className="text-clinic-gold" size={42} />
                )}
              </span>
              <span className={cn(CAPTION, 'mt-4 block')}>{c.title}</span>
              {(c.issuer || c.issued_year) && <span className="text-clinic-muted mt-1.5 block text-sm">{[c.issuer, c.issued_year].filter(Boolean).join(' · ')}</span>}
            </button>
          </Reveal>
        ))}
      </ul>
      <AnimatePresence>{open !== null && certificates[open] && <Lightbox certificate={certificates[open]} count={certificates.length} position={open} onClose={close} onStep={step} />}</AnimatePresence>
    </>
  )
}

function Lightbox({ certificate, count, position, onClose, onStep }) {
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

  const arrow = 'absolute top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-2.5 text-white transition-colors hover:bg-white/25'
  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={certificate.title}
      data-on-dark
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-[#1c0609]/90 p-4 backdrop-blur-sm sm:p-8"
      onClick={onClose}
    >
      <button type="button" onClick={onClose} aria-label="Close" className="absolute top-4 right-4 rounded-full bg-white/10 p-2.5 text-white hover:bg-white/25">
        <X size={20} />
      </button>
      <motion.figure
        key={certificate.uuid}
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.25 }}
        className="flex max-h-full w-full max-w-4xl flex-col items-center"
        onClick={(e) => e.stopPropagation()}
      >
        <img src={certificate.image_url} alt={certificate.title} className="max-h-[78vh] w-auto max-w-full rounded-sm bg-white object-contain shadow-2xl" />
        <figcaption className="mt-4 text-center text-white">
          <span className="font-display text-clinic-gold block text-xl font-semibold tracking-[0.04em]">{certificate.title}</span>
          {(certificate.issuer || certificate.issued_year) && <span className="mt-1 block text-sm text-white/75">{[certificate.issuer, certificate.issued_year].filter(Boolean).join(' · ')}</span>}
          {count > 1 && <span className="mt-2 block text-xs text-white/50">{position + 1} / {count}</span>}
        </figcaption>
      </motion.figure>
      {count > 1 && (
        <>
          <button type="button" aria-label="Previous certificate" className={cn(arrow, 'left-3 sm:left-6')} onClick={(e) => (e.stopPropagation(), onStep(-1))}>
            <ChevronLeft size={22} />
          </button>
          <button type="button" aria-label="Next certificate" className={cn(arrow, 'right-3 sm:right-6')} onClick={(e) => (e.stopPropagation(), onStep(1))}>
            <ChevronRight size={22} />
          </button>
        </>
      )}
    </motion.div>
  )
}
