import { FeatureItemsManager } from '@/components/website-cms/FeatureItemsManager'

export function WhyChooseUsPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Why Choose Us</h1>
        <p className="mt-1 text-sm text-gray-500">Reasons shown in the homepage "Why Choose Us" section</p>
      </div>

      <FeatureItemsManager group="why_choose_us" title="Reasons" itemLabel="Reason" />
    </div>
  )
}
