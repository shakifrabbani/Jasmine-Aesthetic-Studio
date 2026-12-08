import { useState } from 'react'
import { ArrowUpRight, Clock, Mail, MapPin, MessageCircle, Navigation, Phone } from 'lucide-react'
import { ContactMap } from '@/components/sections/Contact/ContactMap'
import { branchDirectionsUrl, branchMapQuery } from '@/utils/branches'
import { getTodayHoursLabel } from '@/utils/businessHours'

/** Public location details come from branch/clinic settings; selecting a card changes the map. */
export function FindUs({ locations = [], isLoading = false }) {
  const [selected, setSelected] = useState(null)
  const active = locations.find((location) => location.key === selected) ?? locations[0]
  const address = active && [active.address, active.city].filter(Boolean).join(', ')

  return (
    <section
      id="find-us"
      aria-labelledby="find-us-heading"
      className="bg-clinic-page border-clinic-line scroll-mt-24 border-t py-16 sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-5 lg:px-8">
        <div className="mb-9 max-w-2xl">
          <p className="text-clinic-brand text-xs font-semibold tracking-[0.24em] uppercase">
            Visit Jasmine
          </p>
          <h2
            id="find-us-heading"
            className="font-display text-clinic-brand mt-3 text-3xl font-semibold sm:text-4xl"
          >
            Find Us
          </h2>
          <p className="text-clinic-muted mt-4 text-sm leading-7">
            Your next visit starts here. Find your location, get directions or call our team before
            you arrive.
          </p>
        </div>

        {isLoading ? (
          <div aria-label="Loading location details" className="grid gap-6 lg:grid-cols-2">
            <div className="bg-clinic-band h-80 animate-pulse rounded-2xl motion-reduce:animate-none" />
            <div className="bg-clinic-band h-80 animate-pulse rounded-2xl motion-reduce:animate-none" />
          </div>
        ) : !active ? (
          <p className="text-clinic-muted text-sm">
            Location details are being updated. Please contact our team to plan your visit.
          </p>
        ) : (
          <div className="grid items-start gap-6 lg:grid-cols-[0.9fr_1.1fr] lg:gap-8">
            <div className="grid min-w-0 gap-4">
              {locations.map((location) => {
                const place = [location.address, location.city].filter(Boolean).join(', ')
                const hours = getTodayHoursLabel(location.business_hours)
                const whatsapp = location.whatsapp?.replace(/\D/g, '').replace(/^0/, '92')
                return (
                  <article
                    key={location.key}
                    className={`bg-clinic-card rounded-2xl border p-5 sm:p-6 ${active.key === location.key ? 'border-clinic-brand shadow-soft' : 'border-clinic-line'}`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelected(location.key)}
                      aria-pressed={active.key === location.key}
                      aria-controls="find-us-map"
                      className="focus-visible:ring-clinic-gold block w-full rounded-md text-left outline-none focus-visible:ring-2"
                    >
                      <span className="flex items-start justify-between gap-3">
                        <span className="font-display text-clinic-brand text-lg leading-snug font-semibold">
                          {location.name}
                        </span>
                        <MapPin size={21} className="text-clinic-brand mt-0.5 shrink-0" />
                      </span>
                      {place && (
                        <span className="text-clinic-muted mt-3 block text-sm leading-6">
                          {place}
                        </span>
                      )}
                      {hours && (
                        <span className="text-clinic-muted mt-3 flex items-center gap-2 text-xs">
                          <Clock size={14} className="shrink-0" />
                          {hours}
                        </span>
                      )}
                      <span className="text-clinic-brand mt-3 block text-xs font-medium">
                        {active.key === location.key
                          ? 'Selected location'
                          : 'Show this location on the map'}
                      </span>
                    </button>
                    <div className="text-clinic-ink mt-4 flex flex-col items-start gap-3 text-sm">
                      {location.phone && (
                        <a
                          href={`tel:${location.phone.replace(/[^\d+]/g, '')}`}
                          className="flex items-center gap-2 hover:underline"
                        >
                          <Phone size={15} className="text-clinic-brand shrink-0" />
                          {location.phone}
                        </a>
                      )}
                      {location.email && (
                        <a
                          href={`mailto:${location.email}`}
                          className="flex max-w-full items-center gap-2 hover:underline"
                        >
                          <Mail size={15} className="text-clinic-brand shrink-0" />
                          <span className="[overflow-wrap:anywhere]">{location.email}</span>
                        </a>
                      )}
                    </div>
                    <div className="mt-5 flex flex-wrap gap-2">
                      {(place || location.map_url) && (
                        <a
                          href={branchDirectionsUrl(location, place)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="bg-primary hover:bg-primary-hover inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold text-white"
                        >
                          <Navigation size={14} /> Get directions
                        </a>
                      )}
                      {whatsapp && (
                        <a
                          href={`https://wa.me/${whatsapp}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="border-clinic-line text-clinic-brand inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-xs font-semibold hover:underline"
                        >
                          <MessageCircle size={14} /> WhatsApp
                        </a>
                      )}
                      <a
                        href={location.bookHref}
                        className="text-clinic-brand inline-flex items-center gap-1 px-2 py-2.5 text-xs font-semibold hover:underline"
                      >
                        Book a visit <ArrowUpRight size={14} />
                      </a>
                    </div>
                  </article>
                )
              })}
            </div>

            <div
              id="find-us-map"
              className="border-clinic-line bg-clinic-band min-w-0 overflow-hidden rounded-2xl border lg:sticky lg:top-24"
            >
              <div className="border-clinic-line bg-clinic-card border-b px-5 py-4">
                <p className="text-clinic-brand text-sm font-semibold" aria-live="polite">
                  {active.name}
                </p>
                {address && <p className="text-clinic-muted mt-1 text-xs leading-5">{address}</p>}
              </div>
              {address ? (
                <div className="h-80 lg:h-[28rem]">
                  <ContactMap
                    address={branchMapQuery(active, address)}
                    title={`${active.name} location map`}
                  />
                </div>
              ) : (
                <p className="text-clinic-muted px-5 py-16 text-sm">
                  Please call our team for the exact location.
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
