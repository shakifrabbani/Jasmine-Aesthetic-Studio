import {
  Hero,
  DealsPackages,
  Services,
  Offer,
  Team,
  WhyChooseUs,
  Testimonials,
  Reviews,
  Pricing,
  Gallery,
  Faq,
  PromoBanner,
  Contact,
} from '@/components/sections'
import { Seo } from '@/components/seo'
import { HomeContentProvider } from '@/providers/HomeContentProvider'

export default function Home() {
  return (
    <HomeContentProvider>
      <Seo
        description="Jasmine Aesthetic Studio in Depalpur — hair treatments, nails and extensions, waxing, massage, and party and bridal makeup. Book online in a minute."
        path="/"
      />
      <Hero />
      <DealsPackages />
      <Services />
      <Offer />
      <Team />
      <WhyChooseUs />
      <Testimonials />
      <Reviews />
      <Pricing />
      <Gallery />
      <Faq />
      <PromoBanner />
      <Contact />
    </HomeContentProvider>
  )
}
