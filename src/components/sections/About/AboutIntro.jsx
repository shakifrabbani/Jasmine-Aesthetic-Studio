import { motion } from 'framer-motion'
import { Container, StatCounter, Skeleton } from '@/components/ui'
import { fadeInUp, staggerContainer } from '@/animations/variants'
import { useAboutPageContent } from '@/hooks/usePublicContent'
import studioImg from '@/assets/images/nails/studio.webp'
import artImg from '@/assets/images/nails/art.webp'

const FALLBACK = {
  title: "About Jasmine Aesthetic Studio",
  subtitle: 'One Year of Beautiful Nails',
  description:
    "Jasmine Aesthetic Studio is a dedicated nail studio for manicures, pedicures, gel, extensions and custom nail art. We started with one simple idea — salon-perfect nails in a clean, friendly space — and in our first year we've grown into multiple branches and thousands of happy clients.",
  years_experience: 1,
  happy_clients: 3000,
  expert_staff: 12,
  services_count: 40,
}

/**
 * About page opener: image collage (main photo + overlapping accent photo +
 * a floating experience badge) paired with the salon's story and a row of
 * animated counters — all CMS-driven, falling back to fixed copy while
 * loading or if the API call fails.
 */
export function AboutIntro() {
  const { data, isLoading } = useAboutPageContent()
  const content = data?.content
  const images = content?.images ?? []

  if (isLoading) {
    return (
      <section className="bg-background-alt py-24">
        <Container>
          <div className="grid items-center gap-16 lg:grid-cols-2">
            <Skeleton className="aspect-4/5 w-full max-w-md" />
            <div className="space-y-4">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          </div>
        </Container>
      </section>
    )
  }

  const title = content?.title || FALLBACK.title
  const subtitle = content?.subtitle || FALLBACK.subtitle
  const description = content?.description || FALLBACK.description
  const yearsExperience = content?.years_experience ?? FALLBACK.years_experience
  const stats = [
    { value: content?.happy_clients ?? FALLBACK.happy_clients, suffix: '+', label: 'Happy Clients' },
    { value: content?.expert_staff ?? FALLBACK.expert_staff, suffix: '+', label: 'Nail Artists' },
    { value: content?.services_count ?? FALLBACK.services_count, suffix: '+', label: 'Nail Services' },
  ]

  return (
    <section className="bg-background-alt py-24">
      <Container>
        <div className="grid items-center gap-16 lg:grid-cols-2">
          <motion.div
            initial={{ opacity: 0, x: -24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.5 }}
            className="relative mx-auto max-w-md lg:mx-0"
          >
            <div className="shadow-soft-lg aspect-4/5 w-full overflow-hidden rounded-lg">
              <img
                src={images[0]?.url ?? studioImg}
                alt="A fresh set of nails at Jasmine Aesthetic Studio"
                loading="eager"
                fetchPriority="high"
                className="h-full w-full object-cover"
              />
            </div>

            <div className="shadow-soft-lg absolute -right-6 -bottom-8 aspect-square w-32 overflow-hidden rounded-lg border-4 border-white sm:w-40">
              <img
                src={images[1]?.url ?? artImg}
                alt="Hand-painted nail art at Jasmine Aesthetic Studio"
                className="h-full w-full object-cover"
              />
            </div>

            {Boolean(yearsExperience) && (
              <div className="shadow-soft-lg absolute -top-6 -left-6 hidden rounded-lg bg-white px-5 py-4 md:block">
                <StatCounter value={yearsExperience} suffix="+" label={yearsExperience === 1 ? 'Year Strong' : 'Years Strong'} className="text-primary-text" />
              </div>
            )}
          </motion.div>

          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.15 }}
            variants={staggerContainer}
          >
            <motion.span
              variants={fadeInUp}
              className="text-primary-text text-xs font-semibold tracking-[0.2em] uppercase"
            >
              {subtitle}
            </motion.span>
            <motion.h1 variants={fadeInUp} className="font-display mt-2 text-4xl font-semibold xl:text-5xl">
              {title}
            </motion.h1>
            <motion.p variants={fadeInUp} className="mt-5 text-neutral-500">
              {description}
            </motion.p>

            <motion.div
              variants={fadeInUp}
              className="mt-10 grid grid-cols-3 gap-6 border-t border-neutral-100 pt-8"
            >
              {stats.map((stat) => (
                <StatCounter key={stat.label} {...stat} />
              ))}
            </motion.div>
          </motion.div>
        </div>
      </Container>
    </section>
  )
}
