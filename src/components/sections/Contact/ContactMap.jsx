/**
 * Google Maps embed via the key-less `output=embed` query form — no API
 * key required, works in a plain iframe. Centers on `address` directly.
 */
export function ContactMap({ address, title = "Trending Nail Bar by Layb's location" }) {
  const src = `https://maps.google.com/maps?q=${encodeURIComponent(address)}&z=15&output=embed`

  return (
    <div className="shadow-soft h-80 w-full overflow-hidden rounded-lg lg:h-full">
      <iframe
        title={title}
        src={src}
        className="h-full w-full border-0 grayscale-[15%]"
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
      />
    </div>
  )
}
