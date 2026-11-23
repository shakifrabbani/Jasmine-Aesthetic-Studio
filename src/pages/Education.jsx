import { PageHero } from '@/components/common/PageHero'
import {
  AcademyCourses,
  AcademyIncludes,
  AcademyCertificateCta,
  AcademyFaq,
} from '@/components/sections'
import { Seo, BreadcrumbJsonLd } from '@/components/seo'
import heroImg from '@/assets/images/nails/art.webp'

export default function Education() {
  return (
    <>
      <Seo
        title="Academy"
        description="Hands-on nail technician courses at the Jasmine Aesthetic Studio Academy — manicure, gel, extensions and nail art, with a certificate on completion."
        path="/education"
      />
      <BreadcrumbJsonLd
        items={[
          { name: 'Home', path: '/' },
          { name: 'Academy', path: '/education' },
        ]}
      />
      <PageHero
        eyebrow="The Academy"
        title="Learn The Craft"
        description="Hands-on nail courses taught by our own nail artists — with a certificate on completion."
        image={heroImg}
        imageAlt="Nail art practice at the Jasmine Aesthetic Studio Academy"
      />
      <AcademyCourses />
      <AcademyIncludes />
      <AcademyCertificateCta />
      <AcademyFaq />
    </>
  )
}
