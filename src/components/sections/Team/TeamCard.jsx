import { memo } from 'react'
import { motion } from 'framer-motion'
import { UserRound } from 'lucide-react'
import { Button, Tag } from '@/components/ui'

/**
 * Luxury team-member card: photo (or a generic fallback), name/role,
 * specialty tags, years of experience, and a personalized "Book with
 * [first name]" CTA.
 * @param {{name:string, designation?:string, experience_years?:number, specialization?:string, photo_url?:string}} member
 */
export const TeamCard = memo(function TeamCard({ member }) {
  const { name, designation: role, experience_years: experience, specialization, photo_url: image } = member
  const firstName = name.split(' ')[0]
  const specialties = specialization
    ? specialization.split(',').map((s) => s.trim()).filter(Boolean)
    : []

  return (
    <motion.div
      whileHover={{ y: -6 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className="group shadow-soft hover:shadow-soft-lg overflow-hidden rounded-lg bg-white transition-shadow duration-300"
    >
      <div className="bg-primary-tint relative aspect-square overflow-hidden">
        {image ? (
          <img
            src={image}
            alt={name}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <UserRound size={48} strokeWidth={1.25} className="text-primary/50" />
          </div>
        )}
      </div>

      <div className="p-4 text-center">
        <h3 className="text-lg font-semibold text-black">{name}</h3>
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
