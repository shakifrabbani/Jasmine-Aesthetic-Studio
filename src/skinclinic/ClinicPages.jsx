import { responsiveImage } from '@/utils/responsiveImage'
import { motion } from 'framer-motion'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, CalendarCheck, CalendarDays, ClipboardCheck, Clock, Mail, MapPin, MessageCircle, Phone, Sparkles, Stethoscope } from 'lucide-react'
import { fadeInUp, staggerContainer } from '@/animations/variants'
import { useState } from 'react'
import { useTheme } from '@/providers/ThemeContext'
import { cn } from '@/utils/cn'
import { ClinicLogo, CRIMSON_GROUND, Eyebrow, GoldenLine, IconCircle, LotusPattern } from './brand'
import { ClinicHero } from './ClinicHero'
import { ClinicSeo, PrimaryLink } from './ClinicLayout'
import { BRAND_STORY, CLINIC_NAME, mapsLink, money, openingHours, socialLinks, useClinicData, whatsappLink } from './clinicData'
import { SocialIcons } from './SocialIcons'
import { CertificateGallery } from './Certificates'
import { MediaGallery } from './MediaGallery'
import { YouTubeShorts } from './YouTubeShorts'
import { FindUs } from '@/components/common/FindUs'
import { CLINIC_BASE } from '@/constants/routes'
import { Reveal } from './Reveal'
import { priceLabel, priceNote, priceOptions } from '@/utils/priceLabel'
import { pictureOf, TREATMENT_TYPES, typeOf } from './treatmentTypes'

const CARD = 'rounded-md border border-clinic-line bg-clinic-card shadow-[0_2px_14px_rgba(69,8,15,0.06)]'
const CARD_HOVER = 'transition-shadow hover:shadow-[0_14px_34px_rgba(69,8,15,0.16)]'
const WRAP = 'mx-auto max-w-7xl px-5 lg:px-8'
const CARD_TITLE = 'font-display text-lg leading-snug font-semibold tracking-[0.04em] text-clinic-brand'
const STATEMENT = 'font-script font-medium italic leading-[1.12]'
const NUMERAL = 'font-script text-2xl font-semibold text-clinic-brand lining-nums'

function Heading({ eyebrow, title }) {
  return (
    <Reveal className="mx-auto max-w-2xl text-center">
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 className="font-display text-clinic-brand mt-3 text-3xl font-semibold tracking-[0.04em] sm:text-4xl">{title}</h2>
      <GoldenLine centred className="mt-5" />
    </Reveal>
  )
}

/** Crimson opening of the inner pages: headline, gold statement, and the clinic's picture in the petal arch. */
function PageBanner({ eyebrow, title, children }) {
  return (
    <section data-on-dark className={cn('relative overflow-hidden', CRIMSON_GROUND)}>
      <LotusPattern className="opacity-55" />
      <div className={cn(WRAP, 'relative flex items-end justify-between gap-10')}>
        <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="max-w-2xl py-12 sm:py-16">
          <motion.div variants={fadeInUp}><Eyebrow onDark>{eyebrow}</Eyebrow></motion.div>
          <motion.h1 variants={fadeInUp} className="font-display mt-3 text-4xl font-semibold tracking-[0.04em] sm:text-5xl">{title}</motion.h1>
          {children && <motion.p variants={fadeInUp} className={cn(STATEMENT, 'text-clinic-gold mt-4 text-2xl sm:text-[1.75rem]')}>{children}</motion.p>}
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          className="ring-clinic-gold mr-6 hidden h-48 w-44 shrink-0 overflow-hidden rounded-t-full ring-1 md:block lg:mr-16 lg:h-56 lg:w-52"
        >
          <motion.img
            {...responsiveImage('/hero/jasmine-clinic-hero.webp', '208px')}
            loading="lazy"
            alt=""
            initial={{ scale: 1.15 }}
            animate={{ scale: 1 }}
            transition={{ duration: 1.6, ease: [0.22, 1, 0.36, 1] }}
            className="h-full w-full object-cover object-[50%_88%]"
          />
        </motion.div>
      </div>
      <span aria-hidden="true" className="bg-clinic-gold absolute inset-x-0 bottom-0 h-0.5" />
    </section>
  )
}

/** A picture, or the symbol until there is one, in the petal arch. */
function ArchPicture({ src, alt, className, children }) {
  const { theme } = useTheme()
  return (
    <div className={cn('from-clinic-media-from to-clinic-media-to flex items-center justify-center overflow-hidden rounded-t-full bg-linear-to-br', className)}>
      {src ? (
        <img {...responsiveImage(src)} alt={alt} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110" />
      ) : (
        (children ?? <ClinicLogo layout="symbol" onDark={theme === 'dark'} className="h-auto w-20 transition-transform duration-500 group-hover:scale-110" />)
      )}
    </div>
  )
}

function TreatmentCard({ treatment, index }) {
  const { isLive, hasTreatments } = useClinicData()
  // "Rs 3,000", "Rs 6,000 – 9,000", "From Rs 3,000" or "Price varies by size"; nothing when the clinic hides prices.
  const price = priceLabel(treatment)
  const options = treatment.price === null ? [] : priceOptions(treatment)
  const note = treatment.price === null && treatment.price_type !== 'on_request' ? null : priceNote(treatment)
  const bookTo = isLive && hasTreatments ? `/book?treatment=${treatment.uuid}` : '/book'
  return (
    <Reveal as="article" index={index} hoverLift className={cn(CARD, CARD_HOVER, 'group flex flex-col p-4')}>
      <ArchPicture src={pictureOf(treatment)} alt={treatment.name} className="aspect-[4/5]" />
      <div className="flex flex-1 flex-col pt-5 text-center">
        <h3 className={CARD_TITLE}>{treatment.name}</h3>
        {treatment.category && <p className="text-clinic-muted mt-1.5 text-[11px] font-medium tracking-[0.2em] uppercase">{treatment.category}</p>}
        {treatment.description && <p className="text-clinic-muted mt-3 line-clamp-3 text-sm leading-relaxed">{treatment.description}</p>}
        <div className="mt-auto pt-5">
          <div className="text-clinic-muted flex min-h-8 flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm">
            {treatment.duration_minutes && <span className="flex items-center gap-1.5 whitespace-nowrap"><Clock size={14} strokeWidth={1.3} />{treatment.duration_minutes} min</span>}
            {price && <span className={cn('whitespace-nowrap', treatment.price_type === 'on_request' ? 'text-clinic-brand text-sm font-medium italic' : NUMERAL)}>{price}</span>}
          </div>
          {options.length > 0 && (
            <ul className="text-clinic-muted mt-1 space-y-0.5 text-xs">
              {options.map((o) => (
                <li key={o.name}>{o.name} · <span className="text-clinic-ink font-medium">{o.price}</span></li>
              ))}
            </ul>
          )}
          {note && <p className="text-clinic-muted mt-1 text-xs">{note}</p>}
          <Link to={bookTo} className="text-clinic-brand border-clinic-line mt-3 flex items-center justify-center gap-1.5 border-t pt-3 text-sm font-semibold hover:underline" aria-label={`Book ${treatment.name}`}>Book <ArrowRight size={15} strokeWidth={1.6} /></Link>
        </div>
      </div>
    </Reveal>
  )
}

/** One kind of treatment: its picture and its name, leading to the treatments of that kind. */
function TreatmentTypeCard({ type, index }) {
  return (
    <Reveal index={index} hoverLift>
      <Link to={`/treatments?type=${type.slug}`} className={cn(CARD, CARD_HOVER, 'group flex h-full flex-col p-4')}>
        <ArchPicture src={type.image} alt="" className="aspect-[4/5]" />
        <h3 className={cn(CARD_TITLE, 'flex flex-1 items-center justify-center gap-2 pt-5 pb-1 text-center')}>
          {type.title}
          <ArrowRight size={16} strokeWidth={1.6} className="shrink-0 transition-transform group-hover:translate-x-1" />
        </h3>
      </Link>
    </Reveal>
  )
}

function DoctorCard({ person, index }) {
  return (
    <Reveal as="article" index={index} hoverLift className={cn(CARD, CARD_HOVER, 'group p-4 text-center')}>
      <ArchPicture src={person.image_url} alt={person.name} className="aspect-[4/5]">
        <span className="font-display text-clinic-brand text-6xl">{person.name.replace(/^Dr\.?\s*/i, '')[0]}</span>
      </ArchPicture>
      <h3 className={cn(CARD_TITLE, 'mt-5')}>{person.name}</h3>
      {person.title && <p className="text-clinic-muted mt-1.5 text-[11px] font-medium tracking-[0.2em] uppercase">{person.title}</p>}
      {person.bio && <p className="text-clinic-muted mt-3 line-clamp-4 text-sm leading-relaxed">{person.bio}</p>}
    </Reveal>
  )
}

function PackageCard({ item, index }) {
  return (
    <Reveal as="article" index={index} hoverLift className={cn(CARD, CARD_HOVER, 'flex flex-col p-7')}>
      <h3 className={cn(CARD_TITLE, 'text-xl')}>{item.name}</h3>
      {item.treatment && <p className="text-clinic-muted mt-1.5 text-[11px] font-medium tracking-[0.2em] uppercase">{item.treatment}</p>}
      <GoldenLine className="mt-4 w-16" />
      {item.description && <p className="text-clinic-muted mt-4 text-sm leading-relaxed">{item.description}</p>}
      <ul className="text-clinic-muted mt-4 space-y-1.5 text-sm">
        <li>{item.sessions_count} session{item.sessions_count === 1 ? '' : 's'}</li>
        <li>Valid for {item.validity_days} days</li>
      </ul>
      <div className="mt-auto flex items-center justify-between gap-3 pt-6">
        <span className={cn(NUMERAL, 'text-3xl')}>{money(item.price)}</span>
        <PrimaryLink to="/book" className="px-6 py-2.5">Book</PrimaryLink>
      </div>
    </Reveal>
  )
}

const STEPS = [
  [CalendarCheck, 'Book', 'Choose a time online. The clinic calls you to confirm it.'],
  [Stethoscope, 'Consult', 'The doctor listens, examines your skin and answers your questions.'],
  [ClipboardCheck, 'Plan', 'You agree a treatment plan that suits your skin and your goals.'],
  [Sparkles, 'Glow', 'Treatment sessions and follow-ups, with your progress on record.'],
]

function BookBand() {
  return (
    <section className={cn(WRAP, 'py-16')}>
      <Reveal data-on-dark className={cn('border-clinic-gold relative overflow-hidden rounded-md border px-6 py-14 text-center sm:px-12', CRIMSON_GROUND)}>
        <LotusPattern className="opacity-55" />
        <div className="relative">
          <Eyebrow onDark>Now booking</Eyebrow>
          <h2 className={cn(STATEMENT, 'mx-auto mt-3 max-w-2xl text-4xl sm:text-5xl')}>Your skin plan starts with a conversation.</h2>
          <GoldenLine centred className="mt-6" />
          <p className="mx-auto mt-5 max-w-lg text-[#ebcfc9]">Tell us what you need and when suits you. We will call to confirm your appointment.</p>
          <Link to="/book" className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#faf5ec] px-8 py-3.5 text-sm font-semibold text-[#7e0f1b] transition-colors hover:bg-[#efddb4]"><CalendarDays size={18} strokeWidth={1.5} /> Book a consultation</Link>
        </div>
      </Reveal>
    </section>
  )
}

/** The brand's belief, and its three words. */
function StoryBand({ action }) {
  const { theme } = useTheme()
  return (
    <section className="relative overflow-hidden py-16 sm:py-20">
      <ClinicLogo layout="symbol" onDark={theme === 'dark'} className="pointer-events-none absolute -top-6 -right-28 w-[34rem] opacity-[0.06]" />
      <div className={cn(WRAP, 'relative grid items-center gap-10 lg:grid-cols-2 lg:gap-16')}>
        <Reveal>
          <Eyebrow>Our story</Eyebrow>
          <h2 className={cn(STATEMENT, 'text-clinic-brand mt-4 text-5xl sm:text-6xl')}>{BRAND_STORY.statement}</h2>
        </Reveal>
        <Reveal index={1}>
          <p className="text-clinic-muted leading-[1.7]">{BRAND_STORY.belief}</p>
          <dl className="mt-9 grid gap-6 sm:grid-cols-3">
            {BRAND_STORY.promises.map(([word, meaning]) => (
              <div key={word} className="border-clinic-gold border-t pt-3">
                <dt className={CARD_TITLE}>{word}</dt>
                <dd className="text-clinic-muted mt-1.5 text-[11px] font-medium tracking-[0.2em] uppercase">{meaning}</dd>
              </div>
            ))}
          </dl>
          {action}
        </Reveal>
      </div>
    </section>
  )
}

function ValuesBand() {
  return (
    <section data-on-dark className={cn('relative overflow-hidden py-16 sm:py-20', CRIMSON_GROUND)}>
      <LotusPattern className="opacity-55" />
      <div className={cn(WRAP, 'relative')}>
        <Reveal><Eyebrow onDark>Values</Eyebrow></Reveal>
        <dl className="mt-6 grid gap-x-9 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {BRAND_STORY.values.map(([word, meaning], i) => (
            <Reveal key={word} index={i} className="border-clinic-gold border-t-2 pt-5">
              <dt className="font-display text-clinic-gold text-xl font-semibold tracking-[0.06em]">{word}</dt>
              <dd className="mt-2.5 text-sm leading-relaxed text-[#ebcfc9]">{meaning}</dd>
            </Reveal>
          ))}
        </dl>
      </div>
    </section>
  )
}

/** The doctor's registrations and certificates, in the order set in the admin panel; `limit` shows the first few and links to the rest. */
function CertificatesBand({ certificates, limit = Infinity }) {
  if (certificates.length === 0) return null
  return (
    <section className="bg-clinic-band border-clinic-line border-t py-16 sm:py-20">
      <div className={WRAP}>
        <Heading eyebrow="Credentials" title="Qualifications & Certificates" />
        <p className="text-clinic-muted mx-auto mt-5 max-w-2xl text-center">The registrations and training behind your care. Tap a certificate to see it in full.</p>
        <div className="mt-11"><CertificateGallery certificates={certificates.slice(0, limit)} /></div>
        {certificates.length > limit && <p className="mt-9 text-center"><Link to="/doctors" className="text-clinic-brand font-semibold hover:underline">See all certificates →</Link></p>}
      </div>
    </section>
  )
}

/** A look inside the clinic: the first few photos and videos of the gallery, with a link to the rest. */
function GalleryBand({ gallery, tinted }) {
  if (gallery.length === 0) return null
  return (
    <section className={cn('py-16 sm:py-20', tinted && 'bg-clinic-band border-clinic-line border-t')}>
      <div className={WRAP}>
        <Heading eyebrow="Gallery" title="Inside Jasmine Skin Clinic" />
        <div className="mt-11"><MediaGallery items={gallery.slice(0, 8)} /></div>
        <p className="mt-9 text-center"><Link to="/gallery" className="text-clinic-brand font-semibold hover:underline">{gallery.length > 8 ? 'See the whole gallery →' : 'Open the gallery →'}</Link></p>
      </div>
    </section>
  )
}

export function HomePage() {
  const { clinic, team, packages, treatments, hasTreatments, certificates = [], gallery = [], isLoading } = useClinicData()
  // The section before the gallery: the packages (tinted only without certificates), else the certificates (tinted).
  const beforeGalleryTinted = packages.length > 0 ? certificates.length === 0 : certificates.length > 0
  const featured = hasTreatments ? treatments.filter((t) => t.is_featured).slice(0, 8) : []
  return (
    <>
      <ClinicSeo description={`${clinic.name}: ${clinic.tagline}. Skin consultations and aesthetic treatments. Book your appointment online.`} />
      <ClinicHero />

      <StoryBand />

      <section className="bg-clinic-band py-16 sm:py-20">
        <div className={WRAP}>
          <Heading eyebrow="Treatments" title="Care for your skin" />
          <div className="mt-11 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">{TREATMENT_TYPES.map((type, i) => <TreatmentTypeCard key={type.slug} type={type} index={i} />)}</div>
          <p className="mt-9 text-center"><Link to="/treatments" className="text-clinic-brand font-semibold hover:underline">See all treatments →</Link></p>
        </div>
      </section>

      {featured.length > 0 && (
        <section className={cn(WRAP, 'py-16 sm:py-20')}>
          <Heading eyebrow="Featured" title="Our signature treatments" />
          <div className="mt-11 flex flex-wrap justify-center gap-6 *:w-full sm:*:w-[calc(50%-0.75rem)] lg:*:w-[calc(25%-1.125rem)]">{featured.map((t, i) => <TreatmentCard key={t.uuid} treatment={t} index={i} />)}</div>
        </section>
      )}

      <section className={cn(WRAP, 'py-16 sm:py-20')}>
        <Heading eyebrow="How it works" title="From first visit to glow" />
        <ol className="mt-11 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(([icon, title, text], i) => (
            <Reveal as="li" key={title} index={i} hoverLift className={cn(CARD, CARD_HOVER, 'p-6')}>
              <div className="flex items-center justify-between">
                <IconCircle icon={icon} />
                <span aria-hidden="true" className="font-script text-clinic-gold text-4xl font-medium">0{i + 1}</span>
              </div>
              <h3 className={cn(CARD_TITLE, 'mt-5')}>{title}</h3>
              <p className="text-clinic-muted mt-2 text-sm leading-relaxed">{text}</p>
            </Reveal>
          ))}
        </ol>
      </section>

      <ValuesBand />

      {team.length > 0 && (
        <section className={cn(WRAP, 'py-16 sm:py-20')}>
          <Heading eyebrow="Our doctors" title="The people who care for you" />
          <div className="mt-11 flex flex-wrap justify-center gap-6 *:w-full sm:*:w-[calc(50%-0.75rem)] lg:*:w-[calc(25%-1.125rem)]">{team.slice(0, 4).map((p, i) => <DoctorCard key={p.uuid} person={p} index={i} />)}</div>
        </section>
      )}
      <CertificatesBand certificates={certificates} limit={6} />
      {packages.length > 0 && (
        // Plain after the certificates' tinted band, tinted without it.
        <section className={cn('py-16 sm:py-20', certificates.length === 0 && 'bg-clinic-band')}>
          <div className={WRAP}>
            <Heading eyebrow="Packages" title="Treatment packages" />
            <div className="mt-11 flex flex-wrap justify-center gap-6 *:w-full md:*:w-[calc(33.333%-1rem)]">{packages.slice(0, 3).map((p, i) => <PackageCard key={p.uuid} item={p} index={i} />)}</div>
          </div>
        </section>
      )}
      <GalleryBand gallery={gallery} tinted={!beforeGalleryTinted} />
      <BookBand />
      <YouTubeShorts />
      <FindUs locations={[{ ...clinic, key: 'clinic', bookHref: `${CLINIC_BASE}/book` }]} isLoading={isLoading} />
    </>
  )
}

const PILL = 'rounded-full border px-5 py-2 text-sm font-medium transition-colors'
// One row that scrolls sideways on a phone (its height never changes as the categories arrive); wrapped and centred from a tablet up.
const PILL_ROW = 'scrollbar-hide -mx-5 mb-10 flex gap-2.5 overflow-x-auto px-5 pb-1 sm:mx-0 sm:flex-wrap sm:justify-center sm:overflow-visible sm:px-0'

export function TreatmentsPage() {
  const { treatments, hasTreatments, categories, isLoading } = useClinicData()
  const [params] = useSearchParams()
  // ?category=<uuid>: one of the clinic's categories; ?type=laser: a kind from the home page, which may span several.
  const category = categories.find((c) => c.uuid === params.get('category'))
  const active = category ? null : TREATMENT_TYPES.find((type) => type.slug === params.get('type'))
  // Category by category, in the clinic's own order, then each category's own order.
  const rank = new Map(categories.map((c, i) => [c.uuid, i]))
  const ordered = [...treatments].sort((x, y) => (rank.get(x.category_uuid) ?? 999) - (rank.get(y.category_uuid) ?? 999))
  const shown = category ? ordered.filter((t) => t.category_uuid === category.uuid) : active ? ordered.filter((t) => typeOf(t) === active) : ordered
  const pills = categories.length > 0
    ? [{ key: 'all', title: 'All', to: '/treatments', current: !category && !active }, ...categories.map((c) => ({ key: c.uuid, title: c.name, to: `/treatments?category=${c.uuid}`, current: c.uuid === category?.uuid }))]
    : [{ key: 'all', title: 'All', to: '/treatments', current: !active }, ...TREATMENT_TYPES.map((t) => ({ key: t.slug, title: t.title, to: `/treatments?type=${t.slug}`, current: t.slug === active?.slug }))]
  return (
    <>
      <ClinicSeo title="Treatments" description={`Skin and aesthetic treatments at ${CLINIC_NAME}.`} />
      <PageBanner eyebrow="What we do" title="Treatments">Every treatment begins with a consultation, so it is right for your skin.</PageBanner>
      <section className={cn(WRAP, 'py-14')}>
        {isLoading ? (
          <div aria-hidden="true" className={PILL_ROW}>
            {[5, 9, 7, 8].map((w) => <span key={w} style={{ width: `${w}rem` }} className="bg-clinic-line/60 h-[38px] shrink-0 animate-pulse rounded-full" />)}
          </div>
        ) : hasTreatments && (
          <nav aria-label="Kinds of treatment" className={PILL_ROW}>
            {pills.map(({ key, title, to, current }) => (
              <Link key={key} to={to} aria-current={current ? 'true' : undefined} className={cn(PILL, 'shrink-0 whitespace-nowrap', current ? 'border-primary bg-primary text-white dark:border-clinic-gold' : 'border-clinic-line bg-clinic-card text-clinic-brand hover:border-clinic-brand')}>
                {title}
              </Link>
            ))}
          </nav>
        )}
        {category?.description && <p className="text-clinic-muted mx-auto -mt-4 mb-10 max-w-2xl text-center">{category.description}</p>}
        {isLoading ? (
          <Placeholders count={8} className="flex flex-wrap justify-center gap-6 *:w-full sm:*:w-[calc(50%-0.75rem)] lg:*:w-[calc(25%-1.125rem)]">
            <div className="bg-clinic-line/50 aspect-[4/5] rounded-t-full" />
            <div className={cn(LINE, 'mt-5 w-2/3')} />
            <div className={cn(LINE, 'mt-3 w-1/3')} />
          </Placeholders>
        ) : shown.length > 0 ? (
          <div className="flex flex-wrap justify-center gap-6 *:w-full sm:*:w-[calc(50%-0.75rem)] lg:*:w-[calc(25%-1.125rem)]">{shown.map((t, i) => <TreatmentCard key={t.uuid} treatment={t} index={i} />)}</div>
        ) : (
          <ComingSoon>Ask us about {category?.name ?? active?.title ?? 'this treatment'} when you book a consultation.</ComingSoon>
        )}
      </section>
      <BookBand />
    </>
  )
}

/** Placeholders the size of the cards that are loading, so nothing jumps when they arrive. */
function Placeholders({ count, className, children }) {
  return (
    <div aria-hidden="true" className={className}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={cn(CARD, 'animate-pulse p-4')}>{children}</div>
      ))}
    </div>
  )
}

const LINE = 'bg-clinic-line/70 mx-auto h-3 rounded-full'

function ComingSoon({ children }) {
  return <p className={cn(CARD, 'text-clinic-muted mx-auto max-w-lg p-8 text-center')}>{children}</p>
}

export function PackagesPage() {
  const { packages, isLoading } = useClinicData()
  return (
    <>
      <ClinicSeo title="Packages" />
      <PageBanner eyebrow="Courses of care" title="Packages">A course of sessions, planned and kept on record.</PageBanner>
      <section className={cn(WRAP, 'py-14')}>
        {packages.length > 0 ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{packages.map((p, i) => <PackageCard key={p.uuid} item={p} index={i} />)}</div>
        ) : isLoading ? (
          // The size of the "ask us" note: the clinic has no packages online yet, and a list arriving later only grows downwards.
          <div aria-hidden="true" className={cn(CARD, 'mx-auto max-w-lg animate-pulse p-8')}>
            <div className={cn(LINE, 'my-1.5 w-3/4')} />
          </div>
        ) : (
          <ComingSoon>Ask us about treatment packages when you visit or call.</ComingSoon>
        )}
      </section>
      <BookBand />
    </>
  )
}

export function DoctorsPage() {
  const { team, certificates = [], isLoading } = useClinicData()
  return (
    <>
      <ClinicSeo title="Doctors" />
      <PageBanner eyebrow="The team" title="Our Doctors">Meet the people looking after your skin.</PageBanner>
      <section className={cn(WRAP, 'py-14')}>
        {team.length > 0 ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">{team.map((p, i) => <DoctorCard key={p.uuid} person={p} index={i} />)}</div>
        ) : isLoading ? (
          <Placeholders count={4} className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <div className="bg-clinic-line/50 aspect-[4/5] rounded-t-full" />
            <div className={cn(LINE, 'mt-5 w-2/3')} />
            <div className={cn(LINE, 'mt-3 w-1/2')} />
          </Placeholders>
        ) : (
          <ComingSoon>Our doctors will be introduced here soon.</ComingSoon>
        )}
      </section>
      <CertificatesBand certificates={certificates} />
      <BookBand />
    </>
  )
}

const GALLERY_KINDS = [['all', 'All'], ['photo', 'Photos'], ['video', 'Videos']]

export function GalleryPage() {
  const { gallery = [] } = useClinicData()
  const [kind, setKind] = useState('all')
  const both = gallery.some((g) => g.kind === 'photo') && gallery.some((g) => g.kind === 'video')
  const shown = kind === 'all' ? gallery : gallery.filter((g) => g.kind === kind)
  return (
    <>
      <ClinicSeo title="Gallery" description={`Photos and videos from ${CLINIC_NAME}: the clinic, the team and our treatments.`} />
      <PageBanner eyebrow="A look inside" title="Gallery">The clinic, the team and the care, in pictures and video.</PageBanner>
      <section className={cn(WRAP, 'py-14')}>
        {both && (
          <div role="group" aria-label="Show" className="mb-10 flex flex-wrap justify-center gap-2.5">
            {GALLERY_KINDS.map(([key, title]) => (
              <button key={key} type="button" aria-pressed={kind === key} onClick={() => setKind(key)} className={cn(PILL, kind === key ? 'border-primary bg-primary text-white dark:border-clinic-gold' : 'border-clinic-line bg-clinic-card text-clinic-brand hover:border-clinic-brand')}>
                {title}
              </button>
            ))}
          </div>
        )}
        {shown.length > 0 ? <MediaGallery key={kind} items={shown} /> : <ComingSoon>Photos and videos of the clinic will be here soon.</ComingSoon>}
      </section>
      <BookBand />
    </>
  )
}

export function AboutPage() {
  const { clinic } = useClinicData()
  return (
    <>
      <ClinicSeo title="About" description={BRAND_STORY.belief} />
      <PageBanner eyebrow="Skin · Aesthetics · Wellness" title="About the clinic">{clinic.tagline}</PageBanner>
      <StoryBand action={<PrimaryLink to="/book" className="mt-9">Book a consultation</PrimaryLink>} />
      {clinic.about && (
        <section className={cn(WRAP, 'pb-16')}><Reveal className="text-clinic-muted max-w-3xl leading-[1.7] whitespace-pre-line">{clinic.about}</Reveal></section>
      )}
      <section className="bg-clinic-band py-16 sm:py-20">
        <div className={cn(WRAP, 'grid gap-10 md:grid-cols-2 md:gap-16')}>
          {[['Mission', BRAND_STORY.mission], ['Vision', BRAND_STORY.vision]].map(([label, text], i) => (
            <Reveal key={label} index={i}>
              <Eyebrow>{label}</Eyebrow>
              <p className={cn(STATEMENT, 'text-clinic-ink mt-4 text-[1.9rem] sm:text-4xl')}>{text}</p>
            </Reveal>
          ))}
        </div>
      </section>
      <ValuesBand />
      <BookBand />
    </>
  )
}

export function ContactPage() {
  const { clinic } = useClinicData()
  const hours = openingHours(clinic.business_hours)
  const rows = [
    [Phone, 'Phone', clinic.phone, clinic.phone && `tel:${clinic.phone.replace(/[^\d+]/g, '')}`],
    [MessageCircle, 'WhatsApp', clinic.whatsapp, whatsappLink(clinic.whatsapp)],
    [Mail, 'Email', clinic.email, clinic.email && `mailto:${clinic.email}`],
    [MapPin, 'Address', [clinic.address, clinic.city].filter(Boolean).join(', '), mapsLink(clinic)],
  ].filter(([, , value]) => value)
  return (
    <>
      <ClinicSeo title="Contact" />
      <PageBanner eyebrow="Talk to us" title="Contact">We are happy to help.</PageBanner>
      <section className={cn(WRAP, 'grid gap-6 py-14 lg:grid-cols-2')}>
        <Reveal className={cn(CARD, 'p-6 sm:p-8')}>
          <h2 className={cn(CARD_TITLE, 'text-2xl')}>Reach us</h2>
          {rows.length === 0 && <p className="text-clinic-muted mt-4">Send us a booking request and we will call you back.</p>}
          <ul className="mt-6 space-y-5">
            {rows.map(([icon, label, value, href]) => (
              <li key={label} className="flex items-center gap-4">
                <IconCircle icon={icon} />
                <span className="min-w-0"><span className="text-clinic-muted block text-[11px] font-medium tracking-[0.2em] uppercase">{label}</span>{href ? <a href={href} className="hover:text-clinic-brand font-medium [overflow-wrap:anywhere]">{value}</a> : <span className="font-medium">{value}</span>}</span>
              </li>
            ))}
          </ul>
          {socialLinks(clinic).length > 0 && <SocialIcons links={socialLinks(clinic)} onLight className="mt-7" />}
          <PrimaryLink to="/book" className="mt-8">Book a consultation</PrimaryLink>
        </Reveal>
        {hours.length > 0 && (
          <Reveal index={1} className={cn(CARD, 'p-6 sm:p-8')}>
            <h2 className={cn(CARD_TITLE, 'text-2xl')}>Opening hours</h2>
            <dl className="divide-clinic-line mt-5 divide-y">{hours.map(([day, label]) => <div key={day} className="flex justify-between py-3"><dt>{day}</dt><dd className="font-medium">{label}</dd></div>)}</dl>
          </Reveal>
        )}
      </section>
    </>
  )
}

export function NotFoundPage() {
  return (
    <section className="px-5 py-28 text-center">
      <ClinicSeo title="Page not found" />
      <meta name="robots" content="noindex" />
      <h1 className="font-display text-clinic-brand text-4xl font-semibold tracking-[0.04em] sm:text-5xl">Page not found</h1>
      <GoldenLine centred className="mt-6" />
      <PrimaryLink to="/" className="mt-8">Back to the clinic</PrimaryLink>
    </section>
  )
}
