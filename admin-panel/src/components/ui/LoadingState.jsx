import { Spinner } from '@/components/ui/Spinner'
import { cn } from '@/utils/cn'

export function LoadingState({ message = 'Loading…', fullPage = false, className }) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-3 text-center',
        fullPage ? 'min-h-screen' : 'py-16',
        className,
      )}
    >
      <Spinner size="lg" />
      {message && <p className="text-sm text-gray-500">{message}</p>}
    </div>
  )
}
