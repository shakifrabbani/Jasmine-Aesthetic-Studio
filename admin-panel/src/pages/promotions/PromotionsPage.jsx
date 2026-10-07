import { useState } from 'react'
import { Tabs } from '@/components/ui'
import { OffersListPage } from '@/pages/offers/OffersListPage'
import { PricingPlansListPage } from '@/pages/pricing-plans/PricingPlansListPage'
import { CouponsListPage } from '@/pages/coupons/CouponsListPage'

const TABS = [
  { value: 'offers', label: 'Offers' },
  { value: 'pricing-plans', label: 'Pricing Plans' },
  { value: 'coupons', label: 'Coupons' },
]

/**
 * "Promotions" nav item — Offers, Pricing Plans, and Coupons merged into one
 * tab, each page's own component untouched, just switched via the tab strip
 * instead of three separate nav items.
 */
export function PromotionsPage() {
  const [tab, setTab] = useState('offers')

  return (
    <div className="space-y-6">
      <Tabs tabs={TABS} active={tab} onChange={setTab} />
      {tab === 'offers' && <OffersListPage />}
      {tab === 'pricing-plans' && <PricingPlansListPage />}
      {tab === 'coupons' && <CouponsListPage />}
    </div>
  )
}
