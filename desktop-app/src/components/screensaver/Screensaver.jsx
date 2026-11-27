import { useEffect, useMemo, useRef, useState } from 'react'
import { Clock3, Sparkles, Star } from 'lucide-react'
import { useSession } from '../../providers/SessionContext'
import { useCatalog } from '../../providers/CatalogContext'
import { formatMoney } from '../../lib/format'
import { BrandLogo, BrandName } from '../brand/BrandMark'

const SPOTLIGHT_MS = 8000
const SPOTLIGHT_MAX = 12
/** Ignore input for a moment after appearing, so the tap/key that ended the idle period can't instantly dismiss it. */
const WAKE_GRACE_MS = 1200
/** A mouse has to travel this far to wake the screen — a bumped desk shouldn't. */
const WAKE_MOVE_PX = 24

const isOnSale = (s) => s.discount_price != null && Number(s.discount_price) < Number(s.price)

/** Deals first, then featured services, then anything discounted — what's worth a passer-by's glance. */
function pickSpotlight(deals, services) {
  const ranked = [...deals, ...services.filter((s) => s.is_featured), ...services.filter((s) => isOnSale(s))]
  const seen = new Set()
  const picked = ranked.filter((s) => !seen.has(s.uuid) && seen.add(s.uuid))
  return (picked.length ? picked : services).slice(0, SPOTLIGHT_MAX)
}

// Fixed sparkle field (positions in %, timings in s) — the same every time, no reflow churn.
const SPARKLES = Array.from({ length: 26 }, (_, i) => ({
  left: (i * 37.3 + 11) % 100,
  top: (i * 61.7 + 7) % 100,
  size: 2 + (i % 3),
  delay: (i * 0.73) % 6,
  duration: 4 + (i % 5),
}))

function useClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 5000)
    return () => clearInterval(id)
  }, [])
  return now
}

/**
 * The till's screensaver, shown after it has sat untouched (15 minutes by
 * default, set per till in Till settings). It lies over the till rather than
 * replacing it, so a half-built bill is exactly where it was on wake.
 *
 * If the owner set a lock-screen photo/video (admin → POS Lock Screen) that
 * fills the screen; otherwise it's the built-in branded scene — logo, clock,
 * and the branch's deals and featured services cycling as a spotlight, so the
 * idle counter doubles as an advert. Everything drifts slowly so nothing
 * burns into the panel. Tap, click, a key, or a real mouse move wakes it.
 */
export function Screensaver({ onWake }) {
  const { settings, branch } = useSession()
  const { services, deals } = useCatalog()
  const currency = settings?.currency ?? 'PKR'
  const mediaUrl = settings?.kiosk_media_url
  const isVideo = settings?.kiosk_media_type === 'video'
  const now = useClock()

  const items = useMemo(() => pickSpotlight(deals, services), [deals, services])
  const [index, setIndex] = useState(0)
  const item = items.length ? items[index % items.length] : null

  useEffect(() => {
    if (items.length < 2) return undefined
    const id = setInterval(() => setIndex((i) => (i + 1) % items.length), SPOTLIGHT_MS)
    return () => clearInterval(id)
  }, [items.length])

  // Wake handling. Keys are swallowed so they can't also act on the till underneath.
  const shownAt = useRef(0)
  const origin = useRef(null)

  useEffect(() => {
    shownAt.current = Date.now()
    const ready = () => Date.now() - shownAt.current > WAKE_GRACE_MS

    const onKey = (event) => {
      event.preventDefault()
      event.stopPropagation()
      if (ready()) onWake()
    }
    const onMove = (event) => {
      if (event.pointerType !== 'mouse') return
      if (!origin.current) origin.current = { x: event.clientX, y: event.clientY }
      const moved = Math.hypot(event.clientX - origin.current.x, event.clientY - origin.current.y)
      if (moved > WAKE_MOVE_PX && ready()) onWake()
    }

    window.addEventListener('keydown', onKey, true)
    window.addEventListener('pointermove', onMove, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('pointermove', onMove, true)
    }
  }, [onWake])

  const onTap = () => {
    if (Date.now() - shownAt.current > WAKE_GRACE_MS) onWake()
  }

  const time = now.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true })
  const [clock, meridiem] = time.split(' ')
  const date = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <div className="ss-root fixed inset-0 z-[200] cursor-none overflow-hidden bg-[#14040a] text-white">
      {mediaUrl ? (
        <>
          {isVideo ? (
            <video src={mediaUrl} className="absolute inset-0 h-full w-full object-cover" autoPlay loop muted playsInline />
          ) : (
            <img src={mediaUrl} alt="" className="ss-kenburns absolute inset-0 h-full w-full object-cover" />
          )}
          <div className="absolute inset-0 bg-linear-to-t from-black/75 via-black/10 to-transparent" />
          <div className="ss-drift absolute bottom-[7vh] left-[5vw] flex items-center gap-[2vw]">
            <BrandLogo surface="dark" className="h-[13vh]" />
            <div>
              <p className="text-[8vh] font-medium leading-none tabular-nums tracking-tight">
                {clock}
                <span className="ml-2 text-[3vh] font-normal text-white/70">{meridiem}</span>
              </p>
              <p className="mt-2 text-[2vh] uppercase tracking-[0.3em] text-white/70">{date}</p>
            </div>
          </div>
        </>
      ) : (
        <>
          {/* Backdrop: maroon night, drifting burgundy and rose glows, an orbiting ring, twinkles. */}
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_30%_20%,#5a1222_0%,#2b0a12_45%,#14040a_80%)]" />
          <div className="ss-blob-a absolute -left-[10vw] top-[8vh] h-[60vh] w-[60vh] rounded-full bg-primary/50 blur-[110px]" />
          <div className="ss-blob-b absolute -right-[8vw] bottom-[-10vh] h-[70vh] w-[70vh] rounded-full bg-[#c25a6e]/25 blur-[120px]" />
          <div className="ss-blob-c absolute left-[40vw] top-[-20vh] h-[45vh] w-[45vh] rounded-full bg-[#7a1628]/40 blur-[100px]" />
          <div className="absolute left-1/2 top-1/2 h-[150vh] w-[150vh] -translate-x-1/2 -translate-y-1/2">
            <div className="ss-orbit h-full w-full rounded-full" />
          </div>
          <div className="absolute left-1/2 top-1/2 h-[118vh] w-[118vh] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.06]" />
          {SPARKLES.map((s, i) => (
            <span
              key={i}
              className="ss-twinkle absolute rounded-full bg-white"
              style={{ left: `${s.left}%`, top: `${s.top}%`, width: s.size, height: s.size, animationDelay: `${s.delay}s`, animationDuration: `${s.duration}s` }}
            />
          ))}

          <div className={`ss-drift relative grid h-full items-center gap-[5vw] px-[7vw] ${item ? 'grid-cols-[1.05fr_1fr]' : 'grid-cols-1'}`}>
            {/* Brand + clock */}
            <div className="flex flex-col items-center text-center">
              <BrandLogo surface="dark" className="ss-breathe h-[26vh] drop-shadow-[0_0_40px_rgba(236,188,198,0.25)]" />
              <BrandName surface="dark" size="lg" align="center" className="mt-[2.4vh]" />
              <p className="mt-[3.2vh] text-[11vh] font-medium leading-none tabular-nums tracking-tight">
                {clock}
                <span className="ml-3 text-[4vh] font-normal text-white/60">{meridiem}</span>
              </p>
              <p className="mt-[1.6vh] text-[2.1vh] uppercase tracking-[0.35em] text-white/60">{date}</p>
              {branch?.name && (
                <p className="mt-[2.4vh] inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-[1.8vh] text-primary-light">
                  <span className="h-1.5 w-1.5 rounded-full bg-brand-champagne" /> {branch.name}
                </p>
              )}
            </div>

            {/* Spotlight: one deal / featured service at a time */}
            {item && <Spotlight key={item.uuid} item={item} currency={currency} count={items.length} index={index % items.length} />}
          </div>
        </>
      )}

      <div className="pointer-events-none absolute bottom-[3.5vh] left-1/2 -translate-x-1/2">
        <p className="flex items-center gap-2.5 rounded-full bg-black/35 px-5 py-2 text-[1.7vh] text-white/80 backdrop-blur">
          <span className="ss-ping h-2 w-2 rounded-full bg-primary-light" /> Tap anywhere to continue
        </p>
      </div>

      {/* One full-screen hit area over everything: a tap anywhere wakes the till. */}
      <button type="button" onClick={onTap} aria-label="Screensaver — tap to continue" className="absolute inset-0 z-10 cursor-none" />
    </div>
  )
}

function Spotlight({ item, currency, count, index }) {
  // A missing/broken photo just drops out — the card reads fine without one.
  const [showImage, setShowImage] = useState(Boolean(item.image_url))
  const isDeal = item.category === 'Deals & Packages'
  const sale = isOnSale(item)
  const price = sale ? item.discount_price : item.price
  const label = isDeal ? 'Deal of the day' : item.is_featured ? 'Featured service' : 'On offer now'
  const Icon = isDeal ? Sparkles : Star

  return (
    <div className="ss-card-in rounded-[3vh] border border-white/15 bg-white/[0.07] p-[3.2vh] shadow-[0_30px_80px_rgba(0,0,0,0.45)] backdrop-blur-xl">
      <p className="inline-flex items-center gap-2 rounded-full bg-primary px-3.5 py-1 text-[1.6vh] font-semibold uppercase tracking-[0.18em]">
        <Icon size={14} /> {label}
      </p>

      {showImage && (
        <img src={item.image_url} alt="" onError={() => setShowImage(false)} className="mt-[2.4vh] h-[24vh] w-full rounded-[2vh] object-cover" />
      )}

      <p className="mt-[2.4vh] font-display text-[4.4vh] font-semibold leading-tight">{item.name}</p>
      {item.description && <p className="mt-[1.2vh] line-clamp-2 text-[2vh] leading-relaxed text-white/65">{item.description}</p>}

      <div className="mt-[2.6vh] flex flex-wrap items-end gap-x-4 gap-y-2">
        <span className="text-[5.2vh] font-semibold leading-none">{formatMoney(price, currency)}</span>
        {sale && <span className="pb-1 text-[2.4vh] text-white/45 line-through">{formatMoney(item.price, currency)}</span>}
        {sale && (
          <span className="mb-1 rounded-full bg-white px-3 py-0.5 text-[1.7vh] font-bold text-primary-text">
            Save {formatMoney(Number(item.price) - Number(item.discount_price), currency)}
          </span>
        )}
        {item.duration_minutes ? (
          <span className="mb-1 ml-auto inline-flex items-center gap-1.5 text-[1.9vh] text-white/60">
            <Clock3 size={15} /> {item.duration_minutes} min
          </span>
        ) : null}
      </div>

      <p className="mt-[2.6vh] text-[1.8vh] text-white/55">Ask at the counter — we&apos;ll get you booked in.</p>

      {count > 1 && (
        <div className="mt-[2.2vh] flex gap-1.5">
          {Array.from({ length: count }, (_, i) => (
            <span key={i} className={`h-1 rounded-full transition-all ${i === index ? 'w-6 bg-primary-light' : 'w-2 bg-white/25'}`} />
          ))}
        </div>
      )}
    </div>
  )
}
