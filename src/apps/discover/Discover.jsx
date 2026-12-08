import { useState } from 'react'
import {
  ArrowDown,
  ArrowRight,
  Clock,
  MapPin,
  Phone,
  Search,
  Sparkles,
  Stethoscope,
  X,
} from 'lucide-react'
import { MediaGallery } from '@/skinclinic/MediaGallery'
import { YouTubeShorts } from '@/skinclinic/YouTubeShorts'
import { FindUs } from '@/components/common/FindUs'
import { HomeReveal as Reveal } from '../HomeMotion'
import { priceLabel } from '@/utils/priceLabel'
import { BUSINESS, useDiscover } from './useDiscover'
import { Logo } from '@/components/ui/Logo'
import { ThemeToggle } from '@/components/ui/ThemeToggle'

const WRAP = 'mx-auto w-full max-w-7xl px-5 lg:px-8'
const PILL =
  'inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold transition-colors'
const PRIMARY = `${PILL} bg-primary text-white hover:bg-primary-hover dark:ring-1 dark:ring-clinic-gold`
const OUTLINE = `${PILL} border border-clinic-field-line text-clinic-brand hover:bg-clinic-band`

function Heading({ label, title, text }) {
  return (
    <Reveal className="max-w-2xl">
      <p className="text-clinic-brand text-xs font-semibold tracking-[0.24em] uppercase">{label}</p>
      <h2 className="font-display text-clinic-brand mt-3 text-3xl leading-tight font-medium sm:text-4xl">
        {title}
      </h2>
      {text && <p className="text-clinic-muted mt-4 max-w-xl text-sm leading-7">{text}</p>}
    </Reveal>
  )
}

function BusinessBadge({ business }) {
  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-[10px] font-semibold tracking-wider uppercase ${business === 'clinic' ? 'bg-clinic-band text-clinic-ink' : 'bg-clinic-band text-clinic-brand'}`}
    >
      {BUSINESS[business].name}
    </span>
  )
}

function Filters({ value, onChange, label }) {
  return (
    <div
      role="group"
      aria-label={label}
      className="border-clinic-line bg-clinic-card inline-flex flex-wrap gap-1 rounded-full border p-1"
    >
      {[
        ['all', 'All of Jasmine'],
        ['studio', 'Studio'],
        ['clinic', 'Clinic'],
      ].map(([id, text]) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
          className={`rounded-full px-4 py-2.5 text-xs font-semibold transition-colors sm:px-5 ${value === id ? 'bg-primary text-white' : 'text-clinic-muted hover:bg-clinic-page'}`}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

function CatalogCard({ item, currency, index = 0 }) {
  const price = item.showPrice
    ? priceLabel(
        item,
        item.business === 'studio' ? currency : 'PKR',
        item.effective_price ?? item.price,
      )
    : null
  return (
    <Reveal
      as="article"
      index={index}
      className="group border-clinic-line bg-clinic-card flex min-w-0 flex-col overflow-hidden rounded-2xl border shadow-[0_4px_20px_rgba(69,8,15,0.03)] transition-shadow hover:shadow-[0_12px_30px_rgba(69,8,15,0.12)]"
    >
      <div className="bg-clinic-band relative aspect-[4/3] overflow-hidden">
        <img
          src={item.image}
          alt=""
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transform-none"
        />
        <div className="absolute top-3 left-3">
          <BusinessBadge business={item.business} />
        </div>
      </div>
      <div className="flex flex-1 flex-col p-5">
        {item.category && (
          <p className="text-clinic-muted text-[10px] font-medium tracking-widest uppercase">
            {item.category}
          </p>
        )}
        <h3 className="font-display text-clinic-brand mt-2 text-lg leading-snug font-semibold">
          {item.name}
        </h3>
        {item.description && (
          <details className="text-clinic-muted mt-3 text-sm">
            <summary className="text-clinic-brand cursor-pointer text-xs font-medium">
              Explore this {item.business === 'clinic' ? 'treatment' : 'service'}
            </summary>
            <p className="mt-2 leading-6 whitespace-pre-line">{item.description}</p>
          </details>
        )}
        <div className="mt-auto pt-5">
          <div className="text-clinic-muted flex min-h-6 flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            {item.duration_minutes > 0 && (
              <span className="inline-flex items-center gap-1">
                <Clock size={13} />
                {item.duration_minutes} min
              </span>
            )}
            {item.sessions_count > 0 && <span>{item.sessions_count} sessions</span>}
            {price && <span className="text-clinic-brand font-semibold">{price}</span>}
          </div>
          <a
            href={item.book}
            className="border-clinic-line text-clinic-brand mt-4 flex items-center justify-between border-t pt-4 text-xs font-semibold hover:underline"
          >
            {item.sessions_count
              ? 'Explore package'
              : item.business === 'clinic'
                ? 'Book a consultation'
                : 'Book this service'}
            <ArrowRight size={16} />
          </a>
        </div>
      </div>
    </Reveal>
  )
}

function Catalog({ items, isLoading, unavailable, currency }) {
  const [business, setBusiness] = useState('all')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [count, setCount] = useState(8)
  const scoped = items.filter((s) => business === 'all' || s.business === business)
  const categories = [...new Set(scoped.map((s) => s.category).filter(Boolean))].sort()
  const visible = scoped.filter(
    (s) =>
      (category === 'all' || s.category === category) &&
      `${s.name} ${s.category ?? ''} ${s.description ?? ''}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  )
  const changeBusiness = (value) => {
    setBusiness(value)
    setCategory('all')
    setCount(8)
  }
  const reset = () => {
    changeBusiness('all')
    setQuery('')
  }
  return (
    <section id="discover-services" className={`${WRAP} scroll-mt-24 py-20`}>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <Heading
          label="Find your next favourite"
          title="Made for your kind of beautiful."
          text="A fresh look, a little time for yourself, or a plan for your skin. Explore both sides of Jasmine in one place."
        />
        <Filters value={business} onChange={changeBusiness} label="Filter services by business" />
      </div>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search
            size={18}
            className="text-clinic-muted pointer-events-none absolute top-3.5 left-4"
          />
          <input
            type="search"
            aria-label="Search services and treatments"
            placeholder="Try facial, hair, laser, nails..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setCount(8)
            }}
            className="border-clinic-field-line bg-clinic-field text-clinic-ink placeholder:text-clinic-muted focus:border-clinic-brand focus:ring-clinic-brand w-full rounded-xl border py-3 pr-4 pl-11 text-sm outline-none focus:ring-1"
          />
        </div>
        <select
          aria-label="Filter by category"
          value={category}
          onChange={(e) => {
            setCategory(e.target.value)
            setCount(8)
          }}
          className="border-clinic-field-line bg-clinic-field text-clinic-muted rounded-xl border px-4 py-3 text-sm sm:max-w-72"
        >
          <option value="all">Every category</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>
      {unavailable && (
        <p role="status" className="text-clinic-muted mt-4 text-sm">
          Some services could not be loaded. You can still explore the available collection or visit
          either business above.
        </p>
      )}
      {isLoading ? (
        <div aria-label="Loading services" className="mt-8 grid grid-cols-2 gap-5 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="bg-clinic-band h-80 animate-pulse rounded-2xl motion-reduce:animate-none"
            />
          ))}
        </div>
      ) : (
        <>
          <p aria-live="polite" className="text-clinic-muted mt-5 text-xs">
            {visible.length} experiences to discover
          </p>
          {visible.length ? (
            <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {visible.slice(0, count).map((item, index) => (
                <CatalogCard key={item.key} index={index} item={item} currency={currency} />
              ))}
            </div>
          ) : (
            <div className="border-clinic-field-line mt-5 rounded-2xl border border-dashed px-5 py-12 text-center">
              <p className="text-clinic-muted text-sm">
                {items.length
                  ? 'No matches yet. Try a different category or search.'
                  : 'Our collection is being updated. Explore the studio or clinic above to plan your visit.'}
              </p>
              {items.length > 0 && (
                <button
                  type="button"
                  onClick={reset}
                  className="text-clinic-brand mt-4 inline-flex items-center gap-2 text-sm font-semibold"
                >
                  <X size={15} /> Clear filters
                </button>
              )}
            </div>
          )}
          {visible.length > count && (
            <div className="mt-8 text-center">
              <button type="button" onClick={() => setCount((n) => n + 8)} className={OUTLINE}>
                Explore more <ArrowDown size={16} />
              </button>
            </div>
          )}
        </>
      )}
    </section>
  )
}

function Gallery({ items }) {
  const [business, setBusiness] = useState('all')
  const [count, setCount] = useState(8)
  const visible = items.filter((g) => business === 'all' || g.business === business)
  if (!items.length) return null
  return (
    <section id="discover-gallery" className="bg-clinic-band scroll-mt-24 py-20">
      <div className={WRAP}>
        <div className="mb-9 flex flex-wrap items-end justify-between gap-6">
          <Heading
            label="The Jasmine journal"
            title="A glimpse into our world."
            text="Details, spaces and moments from our studio and clinic. Tap a photograph or video to take a closer look."
          />
          <Filters
            value={business}
            onChange={(v) => {
              setBusiness(v)
              setCount(8)
            }}
            label="Filter gallery by business"
          />
        </div>
        {visible.length ? (
          <MediaGallery key={business} items={visible.slice(0, count)} />
        ) : (
          <p className="text-clinic-muted py-10 text-center text-sm">
            New moments from {BUSINESS[business].name} will appear here.
          </p>
        )}
        {visible.length > count && (
          <div className="mt-8 text-center">
            <button type="button" className={OUTLINE} onClick={() => setCount((n) => n + 8)}>
              More moments <ArrowDown size={16} />
            </button>
          </div>
        )}
      </div>
    </section>
  )
}

export function Discover() {
  const {
    catalog = [],
    packages = [],
    people = [],
    media = [],
    clinic,
    settings,
    locations = [],
    unavailable = [],
    isLoading,
  } = useDiscover()
  const [packageCount, setPackageCount] = useState(4)
  const [peopleCount, setPeopleCount] = useState(8)
  const shorts = clinic?.youtube_shorts ?? []
  const nav = [
    ['#discover', 'Discover'],
    ['#discover-services', 'Services & treatments'],
    ...(packages.length ? [['#discover-packages', 'Packages']] : []),
    ...(people.length ? [['#discover-people', 'Our people']] : []),
    ...(media.length ? [['#discover-gallery', 'Gallery']] : []),
    ...(shorts.length ? [['#youtube-shorts', 'Shorts']] : []),
    ['#find-us', 'Find Us'],
  ]
  return (
    <div id="discover" className="border-clinic-gold scroll-mt-16 border-t">
      <nav
        aria-label="Explore Jasmine"
        className="border-clinic-line bg-clinic-page/95 sticky top-0 z-40 border-b backdrop-blur-lg"
      >
        <div className={`${WRAP} flex items-center gap-2 py-3 sm:gap-6`}>
          <a
            href="#discover"
            aria-label="Discover Jasmine"
            className="font-display text-clinic-brand hidden shrink-0 text-lg font-semibold tracking-widest md:block"
          >
            JASMINE
          </a>
          <div className="text-clinic-muted flex min-w-0 flex-1 gap-5 overflow-x-auto py-2 text-xs font-medium whitespace-nowrap">
            {nav.map(([href, name]) => (
              <a key={href} href={href} className="hover:text-clinic-brand hover:underline">
                {name}
              </a>
            ))}
          </div>
          <ThemeToggle className="border-clinic-line focus-visible:outline-clinic-brand h-11 w-11 shrink-0 border focus-visible:outline-2 focus-visible:outline-offset-2" />
          <a
            href="#discover-visit"
            className="bg-primary hover:bg-primary-hover shrink-0 rounded-full px-4 py-2.5 text-xs font-semibold text-white"
          >
            Plan a visit
          </a>
        </div>
      </nav>

      <section
        className={`${WRAP} grid items-center gap-10 py-16 sm:py-20 lg:grid-cols-[1.05fr_1fr] lg:gap-16`}
      >
        <Reveal>
          <p className="text-clinic-brand text-xs font-semibold tracking-[0.26em] uppercase">
            Two worlds. One Jasmine.
          </p>
          <h2 className="font-display text-clinic-brand mt-5 text-4xl leading-[1.15] sm:text-5xl xl:text-6xl">
            Beauty, care &<br />
            <span className="font-script text-[1.24em] italic">a little you-time.</span>
          </h2>
          <p className="text-clinic-muted mt-6 max-w-md text-sm leading-7">
            The artistry of our aesthetic studio. The considered care of our skin clinic. Find your
            next moment of confidence, all in one place.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#discover-services" className={PRIMARY}>
              Find your experience <ArrowRight size={17} />
            </a>
            <a href={shorts.length ? '#youtube-shorts' : '#discover-visit'} className={OUTLINE}>
              {shorts.length ? 'Watch our stories' : 'Meet Jasmine'}
            </a>
          </div>
          <div className="border-clinic-line text-clinic-muted mt-9 flex flex-wrap gap-x-6 gap-y-3 border-t pt-5 text-xs">
            <span className="flex items-center gap-2">
              <Sparkles size={16} /> Beauty & styling
            </span>
            <span className="flex items-center gap-2">
              <Stethoscope size={16} /> Skin & aesthetics
            </span>
            <span className="flex items-center gap-2">
              <MapPin size={16} /> Depalpur
            </span>
          </div>
        </Reveal>
        <div className="relative grid grid-cols-2 items-start gap-4 pb-10 sm:gap-5">
          <Reveal
            as="a"
            index={0}
            href={BUSINESS.studio.base}
            className="group bg-clinic-band relative mt-10 block overflow-hidden rounded-t-[7rem] rounded-b-2xl"
          >
            <img
              src="/hero/jasmine-hero-3.webp"
              alt="Discover the aesthetic studio"
              loading="lazy"
              className="aspect-[3/4] w-full object-cover transition-transform duration-700 group-hover:scale-105 motion-reduce:transform-none"
            />
            <span className="from-brand-maroon/95 absolute inset-x-0 bottom-0 bg-gradient-to-t to-transparent px-4 pt-12 pb-5 text-white">
              <span className="block text-[10px] tracking-widest uppercase">The art of beauty</span>
              <span className="font-script text-2xl italic sm:text-3xl">The Studio</span>
            </span>
          </Reveal>
          <Reveal
            as="a"
            index={1}
            href={BUSINESS.clinic.base}
            className="group bg-clinic-band relative block overflow-hidden rounded-t-[7rem] rounded-b-2xl"
          >
            <img
              src="/hero/jasmine-clinic-hero.webp"
              alt="Discover the skin clinic"
              loading="lazy"
              className="aspect-[3/4] w-full object-cover transition-transform duration-700 group-hover:scale-105 motion-reduce:transform-none"
            />
            <span className="from-brand-maroon/95 absolute inset-x-0 bottom-0 bg-gradient-to-t to-transparent px-4 pt-12 pb-5 text-white">
              <span className="block text-[10px] tracking-widest uppercase">
                The science of care
              </span>
              <span className="font-script text-2xl italic sm:text-3xl">The Clinic</span>
            </span>
          </Reveal>
          <span
            aria-hidden="true"
            className="font-script border-clinic-page bg-primary text-clinic-gold absolute bottom-0 left-1/2 flex h-24 w-24 -translate-x-1/2 items-center justify-center rounded-full border-8 text-center text-xl leading-5 italic"
          >
            Made
            <br />
            for you.
          </span>
        </div>
      </section>

      <div className="font-script border-clinic-line bg-clinic-band text-clinic-brand border-y px-5 py-5 text-center text-2xl italic sm:text-3xl">
        Your beauty. Your wellbeing. Your Jasmine.
      </div>
      <Catalog
        items={catalog}
        isLoading={isLoading}
        unavailable={unavailable.includes('services') || unavailable.includes('clinic')}
        currency={settings?.currency ?? 'PKR'}
      />

      {packages.length > 0 && (
        <section id="discover-packages" className="bg-clinic-band scroll-mt-24 py-20">
          <div className={WRAP}>
            <Heading
              label="A little more to love"
              title="Your next treat, thoughtfully put together."
              text="Explore studio deals and clinic packages, with the details you need to choose your next visit."
            />
            <div className="mt-9 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {packages.slice(0, packageCount).map((p, index) => (
                <CatalogCard
                  key={p.key}
                  index={index}
                  item={p}
                  currency={settings?.currency ?? 'PKR'}
                />
              ))}
            </div>
            {packages.length > packageCount && (
              <div className="mt-8 text-center">
                <button
                  type="button"
                  className={OUTLINE}
                  onClick={() => setPackageCount((n) => n + 4)}
                >
                  Explore more packages <ArrowDown size={16} />
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {people.length > 0 && (
        <section id="discover-people" className={`${WRAP} scroll-mt-24 py-20`}>
          <Heading
            label="Familiar faces. Personal care."
            title="The people behind your experience."
            text="Meet the artists and clinicians who bring both sides of Jasmine to life."
          />
          <div className="mt-10 grid grid-cols-2 gap-x-5 gap-y-9 md:grid-cols-4">
            {people.slice(0, peopleCount).map((p) => (
              <a
                key={p.key}
                href={
                  p.business === 'clinic'
                    ? `${BUSINESS.clinic.base}/doctors`
                    : `${BUSINESS.studio.base}/#team`
                }
                className="group text-center"
              >
                <div className="border-clinic-field-line bg-clinic-band mx-auto aspect-square max-w-56 overflow-hidden rounded-full border p-2">
                  {p.image ? (
                    <img
                      src={p.image}
                      alt={p.name}
                      loading="lazy"
                      className="h-full w-full rounded-full object-cover transition-transform group-hover:scale-105 motion-reduce:transform-none"
                    />
                  ) : (
                    <Logo variant="mark" markClassName="w-full" className="h-full p-8" />
                  )}
                </div>
                <h3 className="font-display text-clinic-brand mt-5 text-lg font-semibold">
                  {p.name}
                </h3>
                {p.role && <p className="text-clinic-muted mt-1 text-xs">{p.role}</p>}
                <div className="mt-3">
                  <BusinessBadge business={p.business} />
                </div>
              </a>
            ))}
          </div>
          {people.length > peopleCount && (
            <div className="mt-8 text-center">
              <button
                type="button"
                onClick={() => setPeopleCount((n) => n + 8)}
                className={OUTLINE}
              >
                Meet more of our team <ArrowDown size={16} />
              </button>
            </div>
          )}
        </section>
      )}

      <Gallery items={media} />
      <section id="discover-visit" className={`${WRAP} scroll-mt-24 py-20`}>
        <div className="bg-surface-dark text-background relative overflow-hidden rounded-3xl px-6 py-14 text-center sm:px-12">
          <p className="text-clinic-gold text-xs font-semibold tracking-[0.24em] uppercase">
            Make some time for you
          </p>
          <h2 className="font-script mx-auto mt-4 max-w-2xl text-4xl leading-tight italic sm:text-6xl">
            A beautiful experience
            <br />
            starts with a hello.
          </h2>
          <p className="text-primary-soft mx-auto mt-5 max-w-lg text-sm leading-7">
            Choose your destination. Our team will help you take the next step.
          </p>
          <div className="mt-9 flex flex-wrap justify-center gap-4">
            <a
              href={`${BUSINESS.studio.base}/book`}
              className={`${PILL} bg-background text-primary hover:bg-primary-soft`}
            >
              <Sparkles size={17} /> Book the studio <ArrowRight size={16} />
            </a>
            <a
              href={`${BUSINESS.clinic.base}/book`}
              className={`${PILL} border-clinic-gold text-background border hover:bg-white/10`}
            >
              <Stethoscope size={17} /> Book the clinic <ArrowRight size={16} />
            </a>
          </div>
        </div>
      </section>

      <YouTubeShorts items={shorts} />
      <FindUs locations={locations} isLoading={isLoading} />

      <footer className="border-clinic-line bg-clinic-band border-t">
        <div className={`${WRAP} grid gap-10 py-12 md:grid-cols-3`}>
          <div>
            <p className="font-display text-clinic-brand text-2xl font-semibold tracking-[0.15em]">
              JASMINE
            </p>
            <p className="font-script text-clinic-muted mt-3 text-xl italic">
              Two worlds. One place to feel like you.
            </p>
            <a
              href="#discover"
              className="text-clinic-brand mt-5 inline-block text-xs font-semibold hover:underline"
            >
              Back to explore ↑
            </a>
          </div>
          {Object.entries(BUSINESS).map(([key, b]) => {
            const info = key === 'clinic' ? clinic?.clinic : settings
            return (
              <div key={key}>
                <h3 className="font-display text-clinic-brand text-base font-semibold">{b.name}</h3>
                <div className="text-clinic-muted mt-4 flex flex-col items-start gap-3 text-sm">
                  <a href={b.base} className="hover:underline">
                    Explore {b.short.toLowerCase()} <span aria-hidden="true">↗</span>
                  </a>
                  {info?.phone && (
                    <a
                      href={`tel:${info.phone.replace(/[^\d+]/g, '')}`}
                      className="inline-flex items-center gap-2 hover:underline"
                    >
                      <Phone size={14} />
                      {info.phone}
                    </a>
                  )}
                  {info?.address && (
                    <p className="flex gap-2 text-xs leading-6">
                      <MapPin size={14} className="mt-1 shrink-0" />
                      {info.address}
                    </p>
                  )}
                  <a
                    href={`${b.base}/${key === 'clinic' ? 'contact' : 'book'}`}
                    className="text-clinic-brand font-medium hover:underline"
                  >
                    Plan your visit →
                  </a>
                </div>
              </div>
            )
          })}
        </div>
        <div className="border-clinic-line text-clinic-muted border-t px-5 py-5 text-center text-xs">
          © {new Date().getFullYear()} Jasmine Aesthetic Studio & Skin Clinic · Depalpur
        </div>
      </footer>
    </div>
  )
}
