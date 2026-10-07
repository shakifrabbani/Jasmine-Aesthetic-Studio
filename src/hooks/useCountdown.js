import { useState } from 'react'
import { useInterval } from './useInterval'

function getTimeRemaining(targetDate) {
  const total = Math.max(0, targetDate.getTime() - Date.now())
  return {
    total,
    days: Math.floor(total / (1000 * 60 * 60 * 24)),
    hours: Math.floor((total / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((total / (1000 * 60)) % 60),
    seconds: Math.floor((total / 1000) % 60),
  }
}

/**
 * Ticks down to `targetDate`, updating every second. Stops the interval
 * once expired instead of continuing to tick at zero.
 * @param {Date} targetDate
 * @returns {{days:number, hours:number, minutes:number, seconds:number, isExpired:boolean}}
 */
export function useCountdown(targetDate) {
  const [timeLeft, setTimeLeft] = useState(() => getTimeRemaining(targetDate))

  useInterval(() => setTimeLeft(getTimeRemaining(targetDate)), timeLeft.total > 0 ? 1000 : null)

  return { ...timeLeft, isExpired: timeLeft.total <= 0 }
}
