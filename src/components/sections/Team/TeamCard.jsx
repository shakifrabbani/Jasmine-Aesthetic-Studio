import { memo, useState } from 'react'
import { motion } from 'framer-motion'
import { Button, Tag } from '@/components/ui'

// Soft brand gradients for the no-photo monogram, picked per name so a row
// of cards doesn't look stamped out.
const MONOGRAM_TONES = [
  'from-primary-tint via-white to-brand-blush',
  'from-brand-blush via-primary-tint to-white',
  'from-white via-brand-blush to-primary-tint',
  'from-primary-tint via-brand-blush to-white',
]

const toneFor = (name) =>
  MONOGRAM_TONES[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % MONOGRAM_TONES.length]

const initialsOf = (name) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')

/**
 * Luxury team-member card: photo (or a monogram of their initials when there's
 * none, or it fails to load), name/role,
 * specialty tags, years of experience, and a personalized "Book with
 * [first name]" CTA.
 * @param {{name:string, designation?:string, experience_years?:number, specialization?:string, photo_url?:string}} member
 */
export const TeamCard = memo(function TeamCard({ member }) {
  const { name, designation, experience_years: experience, specialization, photo_url: image } = member
  const role = specialization || designation
  const firstName = name.split(' ')[0]
  const [photoFailed, setPhotoFailed] = useState(false)
  const specialties = specialization
    ? specialization.split(',').map((s) => s.trim()).filter(Boolean)
    : []

  return (
    <motion.div
      whileHover={{ y: -6 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className="group shadow-soft hover:shadow-soft-lg overflow-hidden rounded-lg bg-white border border-border transition-shadow duration-300"
    >
      <div className="bg-primary-tint relative aspect-square overflow-hidden">
        {image && !photoFailed ? (
          <img
            src={image}
            alt={name}
            loading="lazy"
            onError={() => setPhotoFailed(true)}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
          />
        ) : (
          <div
            aria-hidden="true"
            className={`relative flex h-full w-full items-center justify-center bg-gradient-to-br ${toneFor(name)}`}
          >
            <span className="border-primary/15 absolute inset-[12%] rounded-full border" />
            <span className="shadow-soft absolute inset-[22%] rounded-full bg-white/80 transition-transform duration-500 group-hover:scale-105" />
            <span className="font-display text-primary-text relative text-5xl font-semibold tracking-wide">
              {initialsOf(name)}
            </span>
          </div>
        )}
      </div>

      <div className="p-4 text-center">
        <h3 className="font-display text-primary-text font-semibold tracking-[0.04em] text-lg">{name}</h3>
        {role && <p className="text-primary-text mt-0.5 text-sm font-medium">{role}</p>}

        {specialties.length > 0 && (
          <div className="mt-2 flex flex-wrap justify-center gap-1.5">
            {specialties.map((specialty) => (
              <Tag key={specialty} variant="filled">
                {specialty}
              </Tag>
            ))}
          </div>
        )}

        {Boolean(experience) && <p className="mt-2 text-sm text-neutral-400">{experience} yrs experience</p>}

        <Button to="/#contact" variant="primary" size="sm" pill className="mt-3 w-full">
          Book with {firstName}
        </Button>
      </div>
    </motion.div>
  )
})
