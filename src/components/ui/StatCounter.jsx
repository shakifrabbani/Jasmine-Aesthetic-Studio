import { useRef } from 'react'
import { useInView } from 'framer-motion'
import { useCountUp } from '@/hooks/useCountUp'
import { cn } from '@/utils/cn'

/**
 * Number that counts up from 0 once it scrolls into view. Generic — usable
 * for any "X+ clients / Y years" style stat, not just the Hero.
 * @param {number} value
 * @param {string} [suffix] e.g. '+', '/5'
 * @param {number} [decimals]
 */
export function StatCounter({ value, suffix = '', decimals = 0, label, className }) {
  const ref = useRef(null)
  const isInView = useInView(ref, { once: true, margin: '-80px' })
  const count = useCountUp(value, { startWhen: isInView, decimals })

  return (
    <div ref={ref} className={cn('flex flex-col items-center', className)}>
      <p className="text-3xl font-semibold xl:text-4xl">
        {decimals > 0 ? count.toFixed(decimals) : count}
        {suffix}
      </p>
      <p className="mt-1 text-sm text-neutral-500">{label}</p>
    </div>
  )
}
