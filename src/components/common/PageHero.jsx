/**
 * Crimson image banner (both themes) used at the top of guide-style pages (Services &
 * Price Guide, Deals & Packages) — eyebrow, title, and a short description
 * over a darkened photo.
 * @param {string} [eyebrow]
 * @param {string} title
 * @param {string} description
 * @param {string} image imported image src
 * @param {string} imageAlt
 */
export function PageHero({ eyebrow = 'The Menu', title, description, image, imageAlt }) {
  return (
    <section data-on-dark className="relative flex min-h-[360px] items-center overflow-hidden bg-linear-to-br from-[#7e0f1b] to-[#45080f] text-[#faf5ec]">
      <img
        src={image}
        alt={imageAlt}
        loading="eager"
        fetchPriority="high"
        className="absolute inset-0 h-full w-full object-cover opacity-30"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#45080f] via-[#7e0f1b]/70 to-[#7e0f1b]/85" />
      <span aria-hidden="true" className="bg-gold absolute inset-x-0 bottom-0 h-0.5" />

      <div className="relative mx-auto w-full max-w-3xl px-6 py-24 text-center">
        <span className="text-gold text-xs font-semibold tracking-[0.3em] uppercase">
          {eyebrow}
        </span>
        <h1 className="font-display mt-3 text-4xl font-semibold tracking-[0.04em] xl:text-5xl">{title}</h1>
        <p className="font-script text-gold mt-4 text-2xl leading-snug italic">{description}</p>
      </div>
    </section>
  )
}
