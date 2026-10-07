import { useEffect, useState } from 'react'
import { Button, Card, Input, Textarea, Checkbox, Skeleton, EmptyState } from '@/components/ui'
import { useHomepageSections, useUpdateHomepageSection } from '@/hooks/useHomepageSections'
import { useToast } from '@/hooks/useToast'

const SECTION_LABELS = {
  services: 'Services Section',
  team: 'Team Section',
  gallery: 'Gallery Section',
  testimonials: 'Testimonial Section',
  pricing: 'Pricing Section',
}

function SectionCard({ section }) {
  const updateSection = useUpdateHomepageSection()
  const toast = useToast()

  const [values, setValues] = useState({
    title: section.title ?? '',
    description: section.description ?? '',
    button_text: section.button_text ?? '',
    item_count: String(section.item_count ?? 6),
    is_active: section.is_active,
  })

  useEffect(() => {
    setValues({
      title: section.title ?? '',
      description: section.description ?? '',
      button_text: section.button_text ?? '',
      item_count: String(section.item_count ?? 6),
      is_active: section.is_active,
    })
  }, [section])

  const set = (key) => (e) => setValues((prev) => ({ ...prev, [key]: e.target.value }))

  const handleSave = () => {
    updateSection.mutate(
      {
        sectionKey: section.section_key,
        values: { ...values, item_count: Number(values.item_count) || 1 },
      },
      {
        onSuccess: () => toast.success('Section updated', `"${SECTION_LABELS[section.section_key] ?? section.section_key}" has been saved.`),
        onError: () => toast.error('Update failed', 'Please try again.'),
      },
    )
  }

  return (
    <Card>
      <Card.Body className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-gray-900">{SECTION_LABELS[section.section_key] ?? section.section_key}</h2>
          <Checkbox
            label="Active"
            checked={values.is_active}
            onChange={(e) => setValues((prev) => ({ ...prev, is_active: e.target.checked }))}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Input label="Section Title" value={values.title} onChange={set('title')} />
          <Input label="Button Text" value={values.button_text} onChange={set('button_text')} />
        </div>

        <Textarea label="Description" rows={2} value={values.description} onChange={set('description')} />

        <Input
          label="Number of Items"
          type="number"
          min="1"
          max="50"
          helperText="How many featured items to show in this homepage section"
          value={values.item_count}
          onChange={set('item_count')}
        />

        <div className="flex justify-end border-t border-gray-100 pt-3">
          <Button size="sm" onClick={handleSave} isLoading={updateSection.isPending}>
            Save
          </Button>
        </div>
      </Card.Body>
    </Card>
  )
}

export function HomepageSectionsPage() {
  const { data: sections, isLoading } = useHomepageSections()

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Homepage Sections</h1>
        <p className="mt-1 text-sm text-gray-500">Control the title, description, and featured-item count for each homepage section</p>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : !sections || sections.length === 0 ? (
        <EmptyState title="No homepage sections configured" />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {sections.map((section) => (
            <SectionCard key={section.section_key} section={section} />
          ))}
        </div>
      )}
    </div>
  )
}
