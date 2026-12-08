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
import { Reveal } from '@/skinclinic/Reveal'
import { priceLabel } from '@/utils/priceLabel'
import { BUSINESS, useDiscover } from './useDiscover'
import symbol from '@/assets/studio/studio-logo-symbol-crimson.svg'

const WRAP = 'mx-auto w-full max-w-7xl px-5 lg:px-8'
const PILL =
  'inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold transition-colors'
const PRIMARY = `${PILL} bg-[#7e0f1b] text-white hover:bg-[#45080f]`
const OUTLINE = `${PILL} border border-[#d6b886] text-[#7e0f1b] hover:bg-[#f0e2ce]`

function Heading({ label, title, text }) {
  return (
    <div className="max-w-2xl">
      <p className="text-xs font-semibold tracking-[0.24em] text-[#7e0f1b] uppercase">{label}</p>
      <h2 className="font-display mt-3 text-3xl leading-tight font-medium text-[#45080f] sm:text-4xl">
        {title}
      </h2>
      {text && <p className="mt-4 max-w-xl text-sm leading-7 text-[#574e50]">{text}</p>}
    </div>
  )
}

function BusinessBadge({ business }) {
  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-[10px] font-semibold tracking-wider uppercase ${business === 'clinic' ? 'bg-[#eee9df] text-[#51432e]' : 'bg-[#f7e4e4] text-[#7e0f1b]'}`}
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
      className="inline-flex flex-wrap gap-1 rounded-full border border-[#ead9b9] bg-white p-1"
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
          className={`rounded-full px-4 py-2.5 text-xs font-semibold transition-colors sm:px-5 ${value === id ? 'bg-[#7e0f1b] text-white' : 'text-[#574e50] hover:bg-[#faf5ec]'}`}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

function CatalogCard({ item, currency }) {
  const price = item.showPrice
    ? priceLabel(
        item,
        item.business === 'studio' ? currency : 'PKR',
        item.effective_price ?? item.price,
      )
    : null
  return (
    <article className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[#ead9b9] bg-white shadow-[0_4px_20px_rgba(69,8,15,0.03)] transition-shadow hover:shadow-[0_12px_30px_rgba(69,8,15,0.12)]">
      <div className="relative aspect-[4/3] overflow-hidden bg-[#efe6e0]">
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
          <p className="text-[10px] font-medium tracking-widest text-[#75605d] uppercase">
            {item.category}
          </p>
        )}
        <h3 className="font-display mt-2 text-lg leading-snug font-semibold text-[#45080f]">
          {item.name}
        </h3>
        {item.description && (
          <details className="mt-3 text-sm text-[#574e50]">
            <summary className="cursor-pointer text-xs font-medium text-[#7e0f1b]">
              Explore this {item.business === 'clinic' ? 'treatment' : 'service'}
            </summary>
            <p className="mt-2 leading-6 whitespace-pre-line">{item.description}</p>
          </details>
        )}
        <div className="mt-auto pt-5">
          <div className="flex min-h-6 flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#574e50]">
            {item.duration_minutes > 0 && (
              <span className="inline-flex items-center gap-1">
                <Clock size={13} />
                {item.duration_minutes} min
              </span>
            )}
            {item.sessions_count > 0 && <span>{item.sessions_count} sessions</span>}
            {price && <span className="font-semibold text-[#7e0f1b]">{price}</span>}
          </div>
          <a
            href={item.book}
            className="mt-4 flex items-center justify-between border-t border-[#efe6e0] pt-4 text-xs font-semibold text-[#7e0f1b] hover:underline"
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
    </article>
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
            className="pointer-events-none absolute top-3.5 left-4 text-[#75605d]"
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
            className="w-full rounded-xl border border-[#d6b886] bg-white py-3 pr-4 pl-11 text-sm outline-none focus:border-[#7e0f1b] focus:ring-1 focus:ring-[#7e0f1b]"
          />
        </div>
        <select
          aria-label="Filter by category"
          value={category}
          onChange={(e) => {
            setCategory(e.target.value)
            setCount(8)
          }}
          className="rounded-xl border border-[#d6b886] bg-white px-4 py-3 text-sm text-[#574e50] sm:max-w-72"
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
        <p role="status" className="mt-4 text-sm text-[#574e50]">
          Some services could not be loaded. You can still explore the available collection or visit
          either business above.
        </p>
      )}
      {isLoading ? (
        <div aria-label="Loading services" className="mt-8 grid grid-cols-2 gap-5 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-80 animate-pulse rounded-2xl bg-[#efe6e0] motion-reduce:animate-none"
            />
          ))}
        </div>
      ) : (
        <>
          <p aria-live="polite" className="mt-5 text-xs text-[#75605d]">
            {visible.length} experiences to discover
          </p>
          {visible.length ? (
            <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {visible.slice(0, count).map((item) => (
                <CatalogCard key={item.key} item={item} currency={currency} />
              ))}
            </div>
          ) : (
            <div className="mt-5 rounded-2xl border border-dashed border-[#d6b886] px-5 py-12 text-center">
              <p className="text-sm text-[#574e50]">
                {items.length
                  ? 'No matches yet. Try a different category or search.'
                  : 'Our collection is being updated. Explore the studio or clinic above to plan your visit.'}
              </p>
              {items.length > 0 && (
                <button
                  type="button"
                  onClick={reset}
                  className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[#7e0f1b]"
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
    <section id="discover-gallery" className="scroll-mt-24 bg-[#f1e8df] py-20">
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
          <p className="py-10 text-center text-sm text-[#574e50]">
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
    <div id="discover" className="scroll-mt-16 border-t border-[#d2ac67]">
      <nav
        aria-label="Explore Jasmine"
        className="sticky top-0 z-40 border-b border-[#ead9b9] bg-[#faf5ec]/95 backdrop-blur-lg"
      >
        <div className={`${WRAP} flex items-center gap-6 py-3`}>
          <a
            href="#discover"
            aria-label="Discover Jasmine"
            className="font-display hidden shrink-0 text-lg font-semibold tracking-widest text-[#7e0f1b] md:block"
          >
            JASMINE
          </a>
          <div className="flex min-w-0 flex-1 gap-5 overflow-x-auto py-2 text-xs font-medium whitespace-nowrap text-[#574e50]">
            {nav.map(([href, name]) => (
              <a key={href} href={href} className="hover:text-[#7e0f1b] hover:underline">
                {name}
              </a>
            ))}
          </div>
          <a
            href="#discover-visit"
            className="shrink-0 rounded-full bg-[#7e0f1b] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#45080f]"
          >
            Plan a visit
          </a>
        </div>
      </nav>

      <section
        className={`${WRAP} grid items-center gap-10 py-16 sm:py-20 lg:grid-cols-[1.05fr_1fr] lg:gap-16`}
      >
        <Reveal>
          <p className="text-xs font-semibold tracking-[0.26em] text-[#7e0f1b] uppercase">
            Two worlds. One Jasmine.
          </p>
          <h2 className="font-display mt-5 text-4xl leading-[1.15] text-[#45080f] sm:text-5xl xl:text-6xl">
            Beauty, care &<br />
            <span className="font-script text-[1.24em] italic">a little you-time.</span>
          </h2>
          <p className="mt-6 max-w-md text-sm leading-7 text-[#574e50]">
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
          <div className="mt-9 flex flex-wrap gap-x-6 gap-y-3 border-t border-[#ead9b9] pt-5 text-xs text-[#574e50]">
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
          <a
            href={BUSINESS.studio.base}
            className="group relative mt-10 block overflow-hidden rounded-t-[7rem] rounded-b-2xl bg-[#e8d9ce]"
          >
            <img
              src="/hero/jasmine-hero-3.webp"
              alt="Discover the aesthetic studio"
              loading="lazy"
              className="aspect-[3/4] w-full object-cover transition-transform duration-700 group-hover:scale-105 motion-reduce:transform-none"
            />
            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#45080f]/95 to-transparent px-4 pt-12 pb-5 text-white">
              <span className="block text-[10px] tracking-widest uppercase">The art of beauty</span>
              <span className="font-script text-2xl italic sm:text-3xl">The Studio</span>
            </span>
          </a>
          <a
            href={BUSINESS.clinic.base}
            className="group relative block overflow-hidden rounded-t-[7rem] rounded-b-2xl bg-[#e8d9ce]"
          >
            <img
              src="/hero/jasmine-clinic-hero.webp"
              alt="Discover the skin clinic"
              loading="lazy"
              className="aspect-[3/4] w-full object-cover transition-transform duration-700 group-hover:scale-105 motion-reduce:transform-none"
            />
            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#45080f]/95 to-transparent px-4 pt-12 pb-5 text-white">
              <span className="block text-[10px] tracking-widest uppercase">
                The science of care
              </span>
              <span className="font-script text-2xl italic sm:text-3xl">The Clinic</span>
            </span>
          </a>
          <span
            aria-hidden="true"
            className="font-script absolute bottom-0 left-1/2 flex h-24 w-24 -translate-x-1/2 items-center justify-center rounded-full border-8 border-[#faf5ec] bg-[#7e0f1b] text-center text-xl leading-5 text-[#efddb4] italic"
          >
            Made
            <br />
            for you.
          </span>
        </div>
      </section>

      <div className="font-script border-y border-[#ead9b9] bg-[#f1e8df] px-5 py-5 text-center text-2xl text-[#7e0f1b] italic sm:text-3xl">
        Your beauty. Your wellbeing. Your Jasmine.
      </div>
      <Catalog
        items={catalog}
        isLoading={isLoading}
        unavailable={unavailable.includes('services') || unavailable.includes('clinic')}
        currency={settings?.currency ?? 'PKR'}
      />

      {packages.length > 0 && (
        <section id="discover-packages" className="scroll-mt-24 bg-[#f7ecea] py-20">
          <div className={WRAP}>
            <Heading
              label="A little more to love"
              title="Your next treat, thoughtfully put together."
              text="Explore studio deals and clinic packages, with the details you need to choose your next visit."
            />
            <div className="mt-9 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {packages.slice(0, packageCount).map((p) => (
                <CatalogCard key={p.key} item={p} currency={settings?.currency ?? 'PKR'} />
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
                <div className="mx-auto aspect-square max-w-56 overflow-hidden rounded-full border border-[#d6b886] bg-[#f1e8df] p-2">
                  {p.image ? (
                    <img
                      src={p.image}
                      alt={p.name}
                      loading="lazy"
                      className="h-full w-full rounded-full object-cover transition-transform group-hover:scale-105 motion-reduce:transform-none"
                    />
                  ) : (
                    <img src={symbol} alt="" className="h-full w-full p-8" />
                  )}
                </div>
                <h3 className="font-display mt-5 text-lg font-semibold text-[#45080f]">{p.name}</h3>
                {p.role && <p className="mt-1 text-xs text-[#574e50]">{p.role}</p>}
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
        <div className="relative overflow-hidden rounded-3xl bg-[#45080f] px-6 py-14 text-center text-[#faf5ec] sm:px-12">
          <p className="text-xs font-semibold tracking-[0.24em] text-[#d2ac67] uppercase">
            Make some time for you
          </p>
          <h2 className="font-script mx-auto mt-4 max-w-2xl text-4xl leading-tight italic sm:text-6xl">
            A beautiful experience
            <br />
            starts with a hello.
          </h2>
          <p className="mx-auto mt-5 max-w-lg text-sm leading-7 text-[#ebcfc9]">
            Choose your destination. Our team will help you take the next step.
          </p>
          <div className="mt-9 flex flex-wrap justify-center gap-4">
            <a
              href={`${BUSINESS.studio.base}/book`}
              className={`${PILL} bg-[#faf5ec] text-[#7e0f1b] hover:bg-[#efddb4]`}
            >
              <Sparkles size={17} /> Book the studio <ArrowRight size={16} />
            </a>
            <a
              href={`${BUSINESS.clinic.base}/book`}
              className={`${PILL} border border-[#d2ac67] text-[#faf5ec] hover:bg-white/10`}
            >
              <Stethoscope size={17} /> Book the clinic <ArrowRight size={16} />
            </a>
          </div>
        </div>
      </section>

      <YouTubeShorts items={shorts} />
      <FindUs locations={locations} isLoading={isLoading} />

      <footer className="border-t border-[#ead9b9] bg-[#f1e8df]">
        <div className={`${WRAP} grid gap-10 py-12 md:grid-cols-3`}>
          <div>
            <p className="font-display text-2xl font-semibold tracking-[0.15em] text-[#7e0f1b]">
              JASMINE
            </p>
            <p className="font-script mt-3 text-xl text-[#574e50] italic">
              Two worlds. One place to feel like you.
            </p>
            <a
              href="#discover"
              className="mt-5 inline-block text-xs font-semibold text-[#7e0f1b] hover:underline"
            >
              Back to explore ↑
            </a>
          </div>
          {Object.entries(BUSINESS).map(([key, b]) => {
            const info = key === 'clinic' ? clinic?.clinic : settings
            return (
              <div key={key}>
                <h3 className="font-display text-base font-semibold text-[#45080f]">{b.name}</h3>
                <div className="mt-4 flex flex-col items-start gap-3 text-sm text-[#574e50]">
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
                    className="font-medium text-[#7e0f1b] hover:underline"
                  >
                    Plan your visit →
                  </a>
                </div>
              </div>
            )
          })}
        </div>
        <div className="border-t border-[#ead9b9] px-5 py-5 text-center text-xs text-[#75605d]">
          © {new Date().getFullYear()} Jasmine Aesthetic Studio & Skin Clinic · Depalpur
        </div>
      </footer>
    </div>
  )
}
