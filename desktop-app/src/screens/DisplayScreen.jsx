import { useEffect, useState } from 'react'
import { useSession } from '../providers/SessionContext'
import { BrandMark } from '../components/brand/BrandMark'

/**
 * Customer-facing display while the till is idle: the promo photo/video the
 * Super Admin set (admin → POS Sales → POS Lock Screen), or a branded
 * welcome. Tap anywhere to return to the till. Not a security lock — the
 * account stays signed in.
 */
export function DisplayScreen({ onExit }) {
  const { settings, branch } = useSession()
  const [now, setNow] = useState(() => new Date())
  const mediaUrl = settings?.kiosk_media_url
  const isVideo = settings?.kiosk_media_type === 'video'

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000)
    return () => clearInterval(id)
  }, [])

  return (
    <button type="button" onClick={onExit} className="relative flex h-full w-full cursor-pointer items-center justify-center overflow-hidden bg-brand-berry text-left">
      {mediaUrl ? (
        isVideo ? (
          <video src={mediaUrl} className="absolute inset-0 h-full w-full object-cover" autoPlay loop muted playsInline />
        ) : (
          <img src={mediaUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
        )
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-primary via-[#c4006b] to-brand-berry">
          <div className="absolute -right-32 -top-32 h-[34rem] w-[34rem] rounded-full border-[40px] border-white/10" />
          <div className="absolute -bottom-40 -left-24 h-[30rem] w-[30rem] rounded-full bg-white/10 blur-3xl" />
        </div>
      )}

      {!mediaUrl && (
        <div className="relative text-center text-white">
          <BrandMark className="mx-auto h-20 w-20 rounded-3xl ring-4 ring-white/30" />
          <p className="mt-8 font-display text-6xl font-semibold">Welcome to</p>
          <p className="mt-2 font-display text-5xl font-semibold text-brand-blush">Trending Nail Bar</p>
          <p className="mt-3 text-sm uppercase tracking-[0.4em] text-white/70">by Layb&apos;s · {branch?.name}</p>
        </div>
      )}

      <div className="absolute bottom-8 left-0 right-0 flex items-center justify-between px-10 text-white/80">
        <span className="rounded-full bg-black/30 px-4 py-2 text-sm backdrop-blur">
          {now.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true })}
        </span>
        <span className="rounded-full bg-black/30 px-4 py-2 text-sm backdrop-blur">Tap anywhere to continue</span>
      </div>
    </button>
  )
}
