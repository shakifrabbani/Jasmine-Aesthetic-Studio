import { motion, useReducedMotion } from 'framer-motion'

const EASE = [0.22, 1, 0.36, 1]

/** Each item observes itself, including cards that arrive after the API response. */
export function HomeReveal({ as = 'div', index = 0, hoverLift = false, children, ...props }) {
  const reduced = useReducedMotion()
  const Tag = motion[as]
  return (
    <Tag
      initial={reduced ? false : { opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{
        duration: reduced ? 0 : 0.7,
        delay: reduced ? 0 : (index % 4) * 0.09,
        ease: EASE,
      }}
      whileHover={!reduced && hoverLift ? { y: -5, transition: { duration: 0.25 } } : undefined}
      {...props}
    >
      {children}
    </Tag>
  )
}

/** Whole words remain readable to assistive technology; layout never changes. */
export function AnimatedWords({ text, italicLast = false }) {
  const reduced = useReducedMotion()
  const words = text.split(' ')
  return (
    <motion.span
      initial={reduced ? false : 'hidden'}
      whileInView="visible"
      viewport={{ once: true }}
      variants={{ visible: { transition: { staggerChildren: reduced ? 0 : 0.1 } } }}
    >
      {words.map((word, index) => (
        <span key={`${index}-${word}`}>
          <motion.span
            className={`inline-block ${italicLast && index === words.length - 1 ? 'italic' : ''}`}
            variants={{ hidden: { opacity: 0, y: 18 }, visible: { opacity: 1, y: 0 } }}
            transition={{ duration: reduced ? 0 : 0.8, ease: EASE }}
          >
            {word}
          </motion.span>
          {index < words.length - 1 ? ' ' : null}
        </span>
      ))}
    </motion.span>
  )
}

/** A single slow image settle, rather than an endless zoom loop. */
export function EntranceImage(props) {
  const reduced = useReducedMotion()
  return (
    <motion.img
      {...props}
      initial={reduced ? false : { scale: 1.055 }}
      whileInView={{ scale: 1 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: reduced ? 0 : 2.2, ease: EASE }}
    />
  )
}
