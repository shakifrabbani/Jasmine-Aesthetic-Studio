import { Loader2 } from 'lucide-react'
import { cn } from '@/utils/cn'

const SIZES = { sm: 16, md: 24, lg: 32 }

export function Spinner({ size = 'md', className }) {
  return <Loader2 size={SIZES[size]} className={cn('animate-spin text-primary', className)} />
}
