import { useState } from 'react'
import { motion } from 'framer-motion'
import { Mail, MessageCircle } from 'lucide-react'
import { Container, SectionHeader, Skeleton } from '@/components/ui'
import { ContactInfo } from './ContactInfo'
import { ContactMap } from './ContactMap'
import { BranchCard } from './BranchCard'
import { branchMapQuery } from '@/utils/branches'
import { socialLinksFrom } from '@/utils/social'
import { fadeInUp, staggerContainer } from '@/animations/variants'
import { useHomeContent } from '@/providers/HomeContentContext'
import { usePublicBranches } from '@/hooks/usePublicContent'
import { SITE_CONFIG } from '@/config/site'

/**
 * "Visit Us" — one card per active branch (address, today's hours, call,
 * book-here, directions) beside a live map of whichever branch is focused.
 * Branch details come from admin -> Branches, so a new branch shows up here
 * the moment the Super Admin activates it.
 *
 * Falls back to the salon-wide contact list (admin -> Website Settings) if
 * the branches can't be loaded, so the section is never empty. WhatsApp is
 * only offered when a number is actually configured.
 */
export function Contact() {
  const { data } = useHomeContent()
  const settings = data?.contact
  const { data: branches, isLoading } = usePublicBranches()
  const [activeUuid, setActiveUuid] = useState(null)

  const list = branches ?? []
  const active = list.find((branch) => branch.uuid === activeUuid) ?? list[0] ?? null
  const email = settings?.email || SITE_CONFIG.contact.email
  const whatsappDigits = (settings?.phone || SITE_CONFIG.contact.whatsapp || '').replace(/[^\d]/g, '')
  const social = socialLinksFrom(settings?.social_media)

  return (
    <section id="contact" className="bg-background scroll-mt-24 py-24">
      <Container>
        <SectionHeader
          eyebrow="Visit Us"
          title={list.length > 1 ? 'Our Branches' : 'Find Us'}
          description="Walk in, call ahead, or book online — we’d love to see you."
        />

        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.1 }}
          variants={staggerContainer}
          className="grid gap-8 lg:grid-cols-2"
        >
          {/* min-w-0: a grid item may otherwise grow to its longest word (the email address) and push the page sideways on a small phone. */}
          <motion.div variants={fadeInUp} className="flex min-w-0 flex-col gap-4">
            {isLoading ? (
              <>
                <Skeleton className="h-44 w-full rounded-lg" />
                <Skeleton className="h-44 w-full rounded-lg" />
              </>
            ) : list.length > 0 ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                {list.map((branch) => (
                  <BranchCard
                    key={branch.uuid}
                    branch={branch}
                    isActive={branch.uuid === active?.uuid}
                    onSelect={() => setActiveUuid(branch.uuid)}
                  />
                ))}
              </div>
            ) : (
              <ContactInfo settings={settings} />
            )}

            <div className="mt-2 flex flex-col gap-3 sm:flex-row">
              <a
                href={`mailto:${email}`}
                className="flex flex-1 items-center justify-center gap-2 rounded-full border border-neutral-200 bg-white px-5 py-3 text-sm font-medium text-black transition-colors hover:border-primary"
              >
                <Mail size={18} className="text-primary-text shrink-0" />
                <span className="min-w-0 [overflow-wrap:anywhere]">{email}</span>
              </a>
              {whatsappDigits && (
                <a
                  href={`https://wa.me/${whatsappDigits}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-1 items-center justify-center gap-2 rounded-full bg-[#25D366] px-5 py-3 text-sm font-semibold text-white shadow-lg transition-transform hover:scale-[1.02]"
                >
                  <MessageCircle size={18} />
                  Chat on WhatsApp
                </a>
              )}
            </div>

            {social.length > 0 && (
              <div className="rounded-2xl border border-neutral-200 bg-white p-5">
                <p className="text-primary-text text-xs font-semibold tracking-[0.2em] uppercase">Follow us</p>
                <p className="mt-1 text-sm text-neutral-500">Fresh sets, offers and behind-the-scenes — every week.</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {social.map(({ platform, label, href, icon: Icon, handle }) => (
                    <a
                      key={platform}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${label}${handle ? ` ${handle}` : ''} (opens in a new tab)`}
                      className="group hover:border-primary hover:bg-primary inline-flex items-center gap-2 rounded-full border border-neutral-200 px-4 py-2 text-sm font-medium text-black transition-colors hover:text-white"
                    >
                      <Icon size={17} className="text-primary-text transition-colors group-hover:text-white" />
                      {label}
                      {handle && <span className="text-neutral-500 transition-colors group-hover:text-white/80">{handle}</span>}
                    </a>
                  ))}
                </div>
              </div>
            )}
          </motion.div>

          <motion.div variants={fadeInUp} className="min-h-80">
            <ContactMap
              address={
                active
                  ? branchMapQuery(active, settings?.address || SITE_CONFIG.contact.address)
                  : settings?.address || SITE_CONFIG.contact.address
              }
              title={active ? `Jasmine Aesthetic Studio — ${active.name}` : undefined}
            />
          </motion.div>
        </motion.div>
      </Container>
    </section>
  )
}
