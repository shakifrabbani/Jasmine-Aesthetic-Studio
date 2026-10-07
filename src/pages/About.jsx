import {
  AboutIntro,
  AboutFeatures,
  AboutMissionVision,
  AboutTimeline,
  AboutAchievements,
} from '@/components/sections'
import { Seo, BreadcrumbJsonLd } from '@/components/seo'

export default function About() {
  return (
    <>
      <Seo
        title="About Us"
        description="Trending Nail Bar by Layb's is a dedicated nail studio with multiple branches across Pakistan. Meet our nail artists and our story."
        path="/about"
      />
      <BreadcrumbJsonLd
        items={[
          { name: 'Home', path: '/' },
          { name: 'About', path: '/about' },
        ]}
      />
      <AboutIntro />
      <AboutFeatures />
      <AboutMissionVision />
      <AboutTimeline />
      <AboutAchievements />
    </>
  )
}
