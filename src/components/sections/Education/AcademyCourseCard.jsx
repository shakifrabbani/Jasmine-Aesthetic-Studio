import { memo } from 'react'
import { motion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'

/**
 * One course listing on the Academy page (src/pages/Education.jsx) — photo
 * alongside duration/level meta, title, flat price, description and a
 * syllabus checklist.
 * @param {{image:string, imageAlt:string, duration:string, level:string, title:string, price:string, description:string, highlights:string[]}} course
 */
export const AcademyCourseCard = memo(function AcademyCourseCard({ course }) {
  const { image, imageAlt, duration, level, title, price, description, highlights } = course

  return (
    <motion.div
      whileHover={{ y: -6 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className="shadow-soft hover:shadow-soft-lg grid h-full overflow-hidden rounded-lg bg-white border border-border transition-shadow duration-300 sm:grid-cols-[1fr_1.3fr]"
    >
      <div className="relative aspect-4/5 sm:aspect-auto">
        <img
          src={image}
          alt={imageAlt}
          loading="lazy"
          className="bg-primary-tint absolute inset-0 h-full w-full object-contain"
        />
      </div>

      <div className="flex h-full flex-col gap-4 p-6 sm:p-8">
        <div>
          <span className="text-xs font-semibold tracking-[0.15em] text-neutral-500 uppercase">
            {duration}
          </span>
          <span className="mt-1 block text-xs tracking-[0.1em] text-neutral-400 uppercase">
            {level}
          </span>
        </div>

        <div>
          <h3 className="font-display text-primary-text font-semibold tracking-[0.04em] text-2xl">{title}</h3>
          <p className="text-primary-text mt-1 text-lg font-semibold">{price}</p>
        </div>

        <p className="text-sm text-neutral-500">{description}</p>

        <ul className="flex flex-1 flex-col gap-2">
          {highlights.map((item) => (
            <li key={item} className="flex items-start gap-2.5 text-sm text-neutral-600">
              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-black" />
              {item}
            </li>
          ))}
        </ul>

        <Link
          to="/#contact"
          className="hover:text-primary-text mt-2 inline-flex w-fit shrink-0 items-center gap-1.5 text-sm font-semibold tracking-wide text-black uppercase transition-colors"
        >
          Enrol / Enquire
          <ArrowRight size={14} />
        </Link>
      </div>
    </motion.div>
  )
})
