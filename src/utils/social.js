import { FacebookIcon, InstagramIcon, TikTokIcon, XIcon } from '@/components/ui/BrandIcons'

const PLATFORMS = {
  instagram: { label: 'Instagram', icon: InstagramIcon },
  tiktok: { label: 'TikTok', icon: TikTokIcon },
  facebook: { label: 'Facebook', icon: FacebookIcon },
  twitter: { label: 'X (Twitter)', icon: XIcon },
}

/** "@handle" from an Instagram/TikTok profile URL, else null. */
function handleOf(platform, href) {
  if (platform !== 'instagram' && platform !== 'tiktok') return null
  try {
    const first = new URL(href).pathname.split('/').filter(Boolean)[0]
    return first ? `@${first.replace(/^@/, '')}` : null
  } catch {
    return null
  }
}

/**
 * The salon's social profiles (Website Settings → social_media) as links,
 * in a fixed order, skipping empty ones. The admin form only hints
 * "https://…", so a handle typed without a protocol (e.g.
 * "instagram.com/trendingnailbar") gets one — otherwise it would render as a
 * relative link that 404s on this site instead of leaving it.
 */
export function socialLinksFrom(socialMedia) {
  return Object.entries(PLATFORMS)
    .filter(([platform]) => socialMedia?.[platform])
    .map(([platform, { label, icon }]) => {
      const url = socialMedia[platform]
      const href = /^https?:\/\//i.test(url) ? url : `https://${url}`
      return { platform, label, href, icon, handle: handleOf(platform, href) }
    })
}
