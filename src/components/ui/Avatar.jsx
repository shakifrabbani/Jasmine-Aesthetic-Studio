import { useState } from 'react'
import { cn } from '@/utils/cn'

const SIZE_CLASSES = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-11 w-11 text-sm',
  lg: 'h-16 w-16 text-lg',
}

function getInitials(name) {
  if (!name) return ''
  return name
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

/**
 * Shows the image; falls back to initials-on-gold if the src is missing or
 * fails to load, so a broken/absent photo never renders a broken-image icon.
 * @param {'sm'|'md'|'lg'} size
 */
export function Avatar({ src, name = '', size = 'md', className, ...props }) {
  const [imageFailed, setImageFailed] = useState(false)

  const showImage = src && !imageFailed

  return (
    <span
      className={cn(
        'bg-primary-tint inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-medium text-black',
        SIZE_CLASSES[size],
        className,
      )}
      {...props}
    >
      {showImage ? (
        <img
          src={src}
          alt={name}
          loading="lazy"
          className="h-full w-full object-cover"
          onError={() => setImageFailed(true)}
        />
      ) : (
        <span aria-label={name}>{getInitials(name) || '?'}</span>
      )}
    </span>
  )
}
