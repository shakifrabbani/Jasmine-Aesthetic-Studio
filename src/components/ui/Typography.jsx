import { cn } from '@/utils/cn'

const HEADING_TAGS = { display: 'h1', h1: 'h1', h2: 'h2', h3: 'h3', h4: 'h4' }

const HEADING_CLASSES = {
  display: 'text-5xl font-semibold leading-tight xl:text-6xl',
  h1: 'text-4xl font-semibold leading-tight xl:text-5xl',
  h2: 'text-3xl font-semibold leading-tight',
  h3: 'text-2xl font-semibold leading-snug',
  h4: 'text-xl font-medium leading-snug',
}

/**
 * @param {'display'|'h1'|'h2'|'h3'|'h4'} variant
 * @param {keyof HEADING_TAGS} [as] override the rendered tag, e.g. visually h1 but semantically h2
 */
export function Heading({ variant = 'h2', as, className, children, ...props }) {
  const Tag = as ?? HEADING_TAGS[variant]
  return (
    <Tag className={cn(HEADING_CLASSES[variant], className)} {...props}>
      {children}
    </Tag>
  )
}

const TEXT_CLASSES = {
  lead: 'text-lg leading-relaxed text-neutral-600',
  body: 'text-base leading-relaxed text-neutral-600',
  small: 'text-sm leading-normal text-neutral-500',
  caption: 'text-xs leading-normal tracking-wide text-neutral-400 uppercase',
}

/**
 * @param {'lead'|'body'|'small'|'caption'} variant
 * @param {keyof JSX.IntrinsicElements} [as] rendered tag, defaults to 'p'
 */
export function Text({ variant = 'body', as: Tag = 'p', className, children, ...props }) {
  return (
    <Tag className={cn(TEXT_CLASSES[variant], className)} {...props}>
      {children}
    </Tag>
  )
}
