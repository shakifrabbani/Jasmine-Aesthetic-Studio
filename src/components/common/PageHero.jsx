/**
 * Image-banner header (light blush in light mode, dark in dark mode) used at the top of guide-style pages (Services &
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
    <section className="relative flex min-h-[360px] items-center overflow-hidden bg-primary-tint dark:bg-black text-black dark:text-white">
      <img
        src={image}
        alt={imageAlt}
        loading="eager"
        fetchPriority="high"
        className="absolute inset-0 h-full w-full object-cover opacity-35 dark:opacity-50"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-white/95 dark:from-black via-white/60 dark:via-black/40 to-white/85 dark:to-black/70" />

      <div className="relative mx-auto w-full max-w-3xl px-6 py-24 text-center">
        <span className="text-primary-text text-xs font-semibold tracking-[0.2em] uppercase dark:text-[#ff6db6]">
          {eyebrow}
        </span>
        <h1 className="mt-3 text-4xl font-semibold xl:text-5xl">{title}</h1>
        <p className="mt-4 text-neutral-600 dark:text-white/70">{description}</p>
      </div>
    </section>
  )
}
