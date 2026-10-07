import { motion } from 'framer-motion'
import { Quote } from 'lucide-react'
import { Avatar, Rating } from '@/components/ui'
import { fadeInUp } from '@/animations/variants'

/** @param {{uuid:string, customer_name:string, rating:number, comment:?string}} review */
export function ReviewCard({ review }) {
  const name = review.customer_name || 'Guest'

  return (
    <motion.div
      variants={fadeInUp}
      className="border-primary/20 flex h-full flex-col gap-4 rounded-lg border bg-white p-6"
    >
      <Quote size={24} className="text-primary/30" fill="currentColor" strokeWidth={0} />
      <Rating value={review.rating} size={16} />
      {review.comment && <p className="grow text-sm text-neutral-600">&ldquo;{review.comment}&rdquo;</p>}
      <div className="mt-auto flex items-center gap-3 pt-2">
        <Avatar name={name} size="sm" />
        <p className="font-medium text-black">{name}</p>
      </div>
    </motion.div>
  )
}
