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
        description="Trending Nail Bar by Layb's — manicures, pedicures, gel polish, acrylic and gel extensions and hand-painted nail art across our branches in Pakistan. Book online in a minute."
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
