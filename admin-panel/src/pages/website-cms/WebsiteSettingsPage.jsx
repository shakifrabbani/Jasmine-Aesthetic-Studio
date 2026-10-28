import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ImagePlus } from 'lucide-react'
import { Button, Card, Input, Textarea, Checkbox, Skeleton } from '@/components/ui'
import { useWebsiteSettings, useUpdateWebsiteSettings } from '@/hooks/useWebsiteSettings'
import { useToast } from '@/hooks/useToast'
import { applyApiErrors } from '@/utils/applyApiErrors'

const DAYS = [
  ['monday', 'Monday'],
  ['tuesday', 'Tuesday'],
  ['wednesday', 'Wednesday'],
  ['thursday', 'Thursday'],
  ['friday', 'Friday'],
  ['saturday', 'Saturday'],
  ['sunday', 'Sunday'],
]

const SOCIAL_PLATFORMS = [
  ['facebook', 'Facebook'],
  ['instagram', 'Instagram'],
  ['twitter', 'Twitter / X'],
  ['tiktok', 'TikTok'],
]

const defaultHours = () => Object.fromEntries(DAYS.map(([key]) => [key, { open: '09:00', close: '18:00', closed: false }]))
const defaultSocial = () => Object.fromEntries(SOCIAL_PLATFORMS.map(([key]) => [key, '']))

const settingsSchema = z.object({
  salon_name: z.string().max(255).or(z.literal('')),
  currency: z.string().max(10).or(z.literal('')),
  timezone: z.string().max(50).or(z.literal('')),
  language: z.string().max(10).or(z.literal('')),
  phone: z.string().max(50).or(z.literal('')),
  email: z.string().email('Enter a valid email').or(z.literal('')),
  address: z.string().max(500).or(z.literal('')),
  google_maps_embed: z.string().or(z.literal('')),
  advance_booking_days: z.string().refine((v) => v === '' || (Number.isInteger(Number(v)) && Number(v) >= 0), 'Enter a whole number'),
  min_notice_hours: z.string().refine((v) => v === '' || (Number.isInteger(Number(v)) && Number(v) >= 0), 'Enter a whole number'),
  allow_online_booking: z.boolean(),
  maintenance_mode: z.boolean(),
  show_service_prices: z.boolean(),
})

function valuesFromSettings(settings) {
  const booking = settings.booking_settings ?? {}
  return {
    salon_name: settings.salon_name ?? '',
    currency: settings.currency ?? '',
    timezone: settings.timezone ?? '',
    language: settings.language ?? '',
    phone: settings.phone ?? '',
    email: settings.email ?? '',
    address: settings.address ?? '',
    google_maps_embed: settings.google_maps_embed ?? '',
    advance_booking_days: booking.advance_booking_days !== undefined ? String(booking.advance_booking_days) : '',
    min_notice_hours: booking.min_notice_hours !== undefined ? String(booking.min_notice_hours) : '',
    allow_online_booking: booking.allow_online_booking ?? true,
    maintenance_mode: settings.maintenance_mode ?? false,
    show_service_prices: settings.show_service_prices ?? true,
  }
}

export function WebsiteSettingsPage() {
  const { data: settings, isLoading } = useWebsiteSettings()
  const updateSettings = useUpdateWebsiteSettings()
  const toast = useToast()

  const [businessHours, setBusinessHours] = useState(defaultHours())
  const [socialMedia, setSocialMedia] = useState(defaultSocial())

  const [logoFile, setLogoFile] = useState(null)
  const [logoPreview, setLogoPreview] = useState(null)
  const logoInputRef = useRef(null)

  const [faviconFile, setFaviconFile] = useState(null)
  const [faviconPreview, setFaviconPreview] = useState(null)
  const faviconInputRef = useRef(null)

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm({ resolver: zodResolver(settingsSchema), defaultValues: valuesFromSettings({}) })

  useEffect(() => {
    if (!settings) return
    reset(valuesFromSettings(settings))
    setBusinessHours({ ...defaultHours(), ...(settings.business_hours ?? {}) })
    setSocialMedia({ ...defaultSocial(), ...(settings.social_media ?? {}) })
    setLogoFile(null)
    setLogoPreview(settings.logo_url ?? null)
    setFaviconFile(null)
    setFaviconPreview(settings.favicon_url ?? null)
  }, [settings, reset])

  const setDay = (day, field, value) => setBusinessHours((prev) => ({ ...prev, [day]: { ...prev[day], [field]: value } }))
  const setSocial = (platform, value) => setSocialMedia((prev) => ({ ...prev, [platform]: value || null }))

  const pickImage = (setFile, setPreview) => (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setFile(file)
    setPreview(URL.createObjectURL(file))
  }

  const onSubmit = (values) => {
    const { advance_booking_days, min_notice_hours, allow_online_booking, maintenance_mode, show_service_prices, ...rest } = values

    const payload = {
      ...rest,
      business_hours: businessHours,
      social_media: socialMedia,
      booking_settings: {
        advance_booking_days: Number(advance_booking_days) || 0,
        min_notice_hours: Number(min_notice_hours) || 0,
        allow_online_booking,
      },
      maintenance_mode,
      show_service_prices,
    }
    if (logoFile) payload.logo = logoFile
    if (faviconFile) payload.favicon = faviconFile

    const onError = (error) => {
      const message = applyApiErrors(error, setError)
      if (message) toast.error('Update failed', message)
    }

    updateSettings.mutate(payload, {
      onSuccess: () => toast.success('Website settings updated', 'Changes are now live on the public site.'),
      onError,
    })
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Card>
          <Card.Body className="space-y-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </Card.Body>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Website Settings</h1>
        <p className="mt-1 text-sm text-gray-500">Salon identity, contact details, hours, and booking rules — shared across the public site</p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Card>
          <Card.Body className="space-y-4">
            <h2 className="text-base font-semibold text-gray-900">Identity</h2>

            <div className="flex flex-wrap gap-6">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Logo</label>
                <div className="flex items-center gap-3">
                  <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-lg border border-dashed border-gray-300 bg-gray-50">
                    {logoPreview ? <img src={logoPreview} alt="" className="h-full w-full object-contain" /> : <ImagePlus size={18} className="text-gray-300" />}
                  </div>
                  <input ref={logoInputRef} type="file" accept="image/*" onChange={pickImage(setLogoFile, setLogoPreview)} className="text-xs text-gray-500 file:mr-2 file:rounded-md file:border-0 file:bg-gray-100 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-gray-700 hover:file:bg-gray-200" />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Favicon</label>
                <div className="flex items-center gap-3">
                  <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-lg border border-dashed border-gray-300 bg-gray-50">
                    {faviconPreview ? <img src={faviconPreview} alt="" className="h-full w-full object-contain" /> : <ImagePlus size={18} className="text-gray-300" />}
                  </div>
                  <input ref={faviconInputRef} type="file" accept="image/*" onChange={pickImage(setFaviconFile, setFaviconPreview)} className="text-xs text-gray-500 file:mr-2 file:rounded-md file:border-0 file:bg-gray-100 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-gray-700 hover:file:bg-gray-200" />
                </div>
              </div>
            </div>

            <Input label="Salon Name" error={errors.salon_name?.message} {...register('salon_name')} />

            <div className="grid grid-cols-3 gap-4">
              <Input label="Currency" helperText="e.g. PKR" error={errors.currency?.message} {...register('currency')} />
              <Input label="Timezone" helperText="e.g. Asia/Karachi" error={errors.timezone?.message} {...register('timezone')} />
              <Input label="Language" helperText="e.g. en" error={errors.language?.message} {...register('language')} />
            </div>
          </Card.Body>
        </Card>

        <Card>
          <Card.Body className="space-y-4">
            <h2 className="text-base font-semibold text-gray-900">Contact</h2>
            <div className="grid grid-cols-2 gap-4">
              <Input label="Phone" error={errors.phone?.message} {...register('phone')} />
              <Input label="Email" type="email" error={errors.email?.message} {...register('email')} />
            </div>
            <Textarea label="Address" rows={2} error={errors.address?.message} {...register('address')} />
            <Textarea label="Google Maps Embed" rows={2} helperText="Paste a Google Maps embed URL or iframe src" error={errors.google_maps_embed?.message} {...register('google_maps_embed')} />
          </Card.Body>
        </Card>

        <Card>
          <Card.Body className="space-y-3">
            <h2 className="text-base font-semibold text-gray-900">Business Hours</h2>
            {DAYS.map(([key, label]) => (
              <div key={key} className="flex flex-wrap items-center gap-3">
                <span className="w-24 shrink-0 text-sm font-medium text-gray-700">{label}</span>
                <input
                  type="time"
                  value={businessHours[key]?.open ?? '09:00'}
                  onChange={(e) => setDay(key, 'open', e.target.value)}
                  disabled={businessHours[key]?.closed}
                  className="rounded-lg border border-gray-300 px-2 py-1.5 text-sm disabled:bg-gray-50 disabled:text-gray-400"
                />
                <span className="text-gray-400">to</span>
                <input
                  type="time"
                  value={businessHours[key]?.close ?? '18:00'}
                  onChange={(e) => setDay(key, 'close', e.target.value)}
                  disabled={businessHours[key]?.closed}
                  className="rounded-lg border border-gray-300 px-2 py-1.5 text-sm disabled:bg-gray-50 disabled:text-gray-400"
                />
                <Checkbox label="Closed" checked={Boolean(businessHours[key]?.closed)} onChange={(e) => setDay(key, 'closed', e.target.checked)} />
              </div>
            ))}
          </Card.Body>
        </Card>

        <Card>
          <Card.Body className="space-y-4">
            <h2 className="text-base font-semibold text-gray-900">Social Media</h2>
            <div className="grid grid-cols-2 gap-4">
              {SOCIAL_PLATFORMS.map(([key, label]) => (
                <Input key={key} label={label} value={socialMedia[key] ?? ''} onChange={(e) => setSocial(key, e.target.value)} placeholder={`https://${key}.com/…`} />
              ))}
            </div>
          </Card.Body>
        </Card>

        <Card>
          <Card.Body className="space-y-4">
            <h2 className="text-base font-semibold text-gray-900">Booking</h2>
            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Advance Booking Window (days)"
                type="number"
                min="0"
                error={errors.advance_booking_days?.message}
                {...register('advance_booking_days')}
              />
              <Input
                label="Minimum Notice (hours)"
                type="number"
                min="0"
                error={errors.min_notice_hours?.message}
                {...register('min_notice_hours')}
              />
            </div>
            <Checkbox label="Allow online booking" {...register('allow_online_booking')} />
          </Card.Body>
        </Card>

        <Card>
          <Card.Body className="space-y-4">
            <h2 className="text-base font-semibold text-gray-900">Prices on the website</h2>
            <Checkbox label="Show the price of services and deals" {...register('show_service_prices')} />
            <p className="text-xs text-gray-500">
              Untick to list services and deals on the website without a price — on the Services page, the home page, the Deals page and the booking form (which then shows no
              total). Prices are quoted at the appointment. The till, the admin panel and membership plans are not affected.
            </p>
          </Card.Body>
        </Card>

        <Card>
          <Card.Body className="space-y-4">
            <h2 className="text-base font-semibold text-gray-900">Maintenance</h2>
            <Checkbox label="Enable maintenance mode" {...register('maintenance_mode')} />
            <p className="text-xs text-gray-400">Shows a maintenance page on the public website.</p>
          </Card.Body>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" isLoading={updateSettings.isPending}>
            Save changes
          </Button>
        </div>
      </form>
    </div>
  )
}
