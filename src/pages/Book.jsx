import { PageHero } from '@/components/common/PageHero'
import { BookingForm } from '@/components/sections'
import { Seo, BreadcrumbJsonLd } from '@/components/seo'
import heroImg from '@/assets/images/nails/manicure.webp'

export default function Book() {
  return (
    <>
      <Seo
        title="Book an Appointment"
        description="Book at Jasmine Aesthetic Studio — pick your branch, services, nail artist and a time, and we'll confirm shortly."
        path="/book"
      />
      <BreadcrumbJsonLd
        items={[
          { name: 'Home', path: '/' },
          { name: 'Book', path: '/book' },
        ]}
      />
      <PageHero
        eyebrow="Appointments"
        title={
          <>
            Reserve Your <em className="italic">Seat.</em>
          </>
        }
        description="Choose your branch and your set — we'll review your request and confirm your booking shortly."
        image={heroImg}
        imageAlt="A fresh manicure at Jasmine Aesthetic Studio"
      />

      <section className="bg-background-alt py-24">
        <div className="mx-auto max-w-3xl px-6 md:px-10 xl:px-20">
          <h2 className="font-display text-3xl font-semibold">Request an appointment</h2>
          <p className="mt-2 text-neutral-500">It takes less than a minute.</p>

          <div className="mt-10">
            <BookingForm />
          </div>
        </div>
      </section>
    </>
  )
}
