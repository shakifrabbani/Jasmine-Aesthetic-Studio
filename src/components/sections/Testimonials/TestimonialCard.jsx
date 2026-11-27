import { motion } from 'framer-motion'
import { Quote } from 'lucide-react'
import { Avatar, Rating } from '@/components/ui'
import { fadeInUp } from '@/animations/variants'

/**
 * Single-quote spotlight card for the testimonials slider. Avatar shows the
 * customer's real photo when the admin uploaded one, falling back to
 * initials otherwise (never a mismatched stylist/team photo).
 * @param {{customer_name:string, position?:string, rating:number, content:string, image_url?:string}} testimonial
 */
export function TestimonialCard({ testimonial }) {
  const { customer_name, position: role, rating, content: quote, image_url: image } = testimonial
  const name = customer_name || 'Guest'

  return (
    <motion.div
      initial="hidden"
      animate="visible"
      exit="hidden"
      variants={fadeInUp}
      className="shadow-soft-lg mx-auto flex max-w-2xl flex-col items-center rounded-lg bg-white border border-border px-8 py-10 text-center sm:px-12 sm:py-12"
    >
      <Quote size={36} className="text-primary/30" fill="currentColor" strokeWidth={0} />

      <p className="mt-4 text-lg text-black sm:text-xl">&ldquo;{quote}&rdquo;</p>

      <Rating value={rating} size={18} className="mt-6" />

      <div className="mt-5 flex items-center gap-3">
        <Avatar src={image} name={name} size="sm" />
        <div className="text-left">
          <p className="font-medium text-black">{name}</p>
          {role && <p className="text-sm text-neutral-500">{role}</p>}
        </div>
      </div>
    </motion.div>
  )
}
