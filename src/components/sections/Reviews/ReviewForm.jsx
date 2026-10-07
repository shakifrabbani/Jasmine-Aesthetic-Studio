import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { motion } from 'framer-motion'
import { Send } from 'lucide-react'
import { Input, Textarea, Button } from '@/components/ui'
import { StarRatingInput } from './StarRatingInput'
import { reviewsApi } from '@/services/api/reviews'

/**
 * Guest review submission — POST /public/reviews. Submits as `pending`;
 * the site never shows it back to the visitor as "published", just
 * acknowledges receipt (see PublicReviewController's success message).
 */
export function ReviewForm() {
  const [rating, setRating] = useState(0)
  const [ratingError, setRatingError] = useState(null)
  const [submitError, setSubmitError] = useState(null)
  const [isSubmitted, setIsSubmitted] = useState(false)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm()

  async function onSubmit(data) {
    setSubmitError(null)

    if (rating === 0) {
      setRatingError('Please choose a star rating')
      return
    }
    setRatingError(null)

    try {
      await reviewsApi.submit({
        name: data.name,
        phone: data.phone,
        rating,
        comment: data.comment || undefined,
      })
      setIsSubmitted(true)
      reset()
      setRating(0)
    } catch (error) {
      setSubmitError(error?.response?.data?.message ?? 'Something went wrong. Please try again.')
    }
  }

  if (isSubmitted) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="flex flex-col items-center gap-2 rounded-lg border border-neutral-200 bg-white px-8 py-12 text-center"
      >
        <p className="text-lg font-medium text-black">Thank you for your review!</p>
        <p className="max-w-sm text-sm text-neutral-500">
          We&rsquo;ve received it and it&rsquo;ll appear here once our team approves it.
        </p>
        <Button variant="secondary" size="sm" className="mt-4" onClick={() => setIsSubmitted(false)}>
          Write Another Review
        </Button>
      </motion.div>
    )
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="flex flex-col gap-6 rounded-lg border border-neutral-200 bg-white p-6 sm:p-8"
    >
      <div>
        <span className="mb-2 block text-xs font-semibold tracking-wide text-neutral-500 uppercase">
          Your Rating
        </span>
        <StarRatingInput value={rating} onChange={(next) => { setRating(next); setRatingError(null) }} />
        {ratingError && <p className="text-error mt-2 text-sm">{ratingError}</p>}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Your Name"
          placeholder="e.g. Ayesha Khan"
          error={errors.name?.message}
          {...register('name', { required: 'Please enter your name' })}
        />
        <Input
          type="tel"
          label="Contact Number"
          placeholder="03xx xxxxxxx"
          error={errors.phone?.message}
          {...register('phone', { required: 'Please enter your contact number' })}
        />
      </div>

      <Textarea
        label="Your Review"
        rows={4}
        placeholder="Tell others about your experience…"
        {...register('comment')}
      />

      {submitError && <p className="text-error text-sm">{submitError}</p>}

      <Button type="submit" variant="dark" size="lg" disabled={isSubmitting} className="w-fit gap-2 self-start">
        {isSubmitting ? 'Submitting…' : 'Submit Review'}
        <Send size={16} />
      </Button>
    </form>
  )
}
