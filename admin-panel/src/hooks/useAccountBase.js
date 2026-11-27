import { useLocation } from 'react-router-dom'
import { CLINIC_HOME } from '@/constants/clinic'

/** Account pages open inside whichever business you are in: '' or '/clinic'. */
export function useAccountBase() {
  return useLocation().pathname.startsWith(CLINIC_HOME) ? CLINIC_HOME : ''
}
