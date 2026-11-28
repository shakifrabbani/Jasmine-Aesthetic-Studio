import { FacebookIcon, InstagramIcon, TikTokIcon } from '@/components/ui/BrandIcons'
import { cn } from '@/utils/cn'

function YouTubeIcon({ size = 17, className }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width={size} height={size} className={className} fill="currentColor">
      <path d="M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12a31 31 0 0 0 .5 4.8 3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.8 31 31 0 0 0-.5-4.8zM9.8 15.1V8.9l5.4 3.1z" />
    </svg>
  )
}

const ICONS = { facebook: FacebookIcon, instagram: InstagramIcon, tiktok: TikTokIcon, youtube: YouTubeIcon }
const NAMES = { facebook: 'Facebook', instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube' }

/** The clinic's social profiles as round, gold-edged icon links. */
export function SocialIcons({ links, onLight, className }) {
  return (
    <ul className={cn('flex gap-3', className)}>
      {links.map(([network, url]) => {
        const Icon = ICONS[network]
        return (
          <li key={network}>
            <a href={url} target="_blank" rel="noopener noreferrer" aria-label={`${CLINIC_LABEL} on ${NAMES[network]}`}
              className={cn('flex h-10 w-10 items-center justify-center rounded-full border transition-colors', onLight ? 'border-clinic-line text-clinic-brand hover:border-clinic-brand' : 'border-clinic-gold/50 text-[#faf5ec] hover:border-clinic-gold hover:text-clinic-gold')}>
              <Icon size={17} className="h-[17px] w-[17px]" />
            </a>
          </li>
        )
      })}
    </ul>
  )
}

const CLINIC_LABEL = 'Jasmine Skin Clinic'
