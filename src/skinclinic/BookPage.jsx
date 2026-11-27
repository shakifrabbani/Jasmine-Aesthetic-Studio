import { useId, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Phone } from 'lucide-react'
import { useTheme } from '@/providers/ThemeContext'
import { cn } from '@/utils/cn'
import { ClinicSeo, PrimaryLink } from './ClinicLayout'
import { ClinicLogo, Eyebrow, GoldenLine } from './brand'
import { CLINIC_NAME, clinicSiteApi, openingHours, useClinicData } from './clinicData'

const INPUT = 'mt-1.5 h-12 w-full rounded-md border bg-clinic-field px-4 text-[15px] dark:scheme-dark focus:ring-2 focus:ring-primary/20 focus:outline-none'

function Field({ label, error, as: As = 'input', className, children, ...props }) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      <As id={id} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-e` : undefined} className={cn(INPUT, As === 'textarea' && 'h-28 py-3', error ? 'border-clinic-danger' : 'focus:border-clinic-brand border-clinic-field-line')} {...props}>{children}</As>
      {error && <p id={`${id}-e`} className="text-clinic-danger mt-1 text-sm">{error}</p>}
    </div>
  )
}

const localDate = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)

/** Appointment request. The clinic confirms it by phone. */
export function BookPage() {
  const { clinic, treatments, team, isLive, hasTreatments } = useClinicData()
  const { theme } = useTheme()
  const [params] = useSearchParams()
  const [values, setValues] = useState({ name: '', phone: '', email: '', treatment_uuid: params.get('treatment') ?? '', staff_uuid: '', date: '', time: '', notes: '', consent: false, website: '' })
  const [errors, setErrors] = useState({})
  const [failure, setFailure] = useState(null)
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState(null)
  const hours = openingHours(clinic.business_hours)
  const [dates] = useState(() => ({ min: localDate(new Date()), max: localDate(new Date(Date.now() + 60 * 86400000)) }))

  const bind = (name) => ({
    value: values[name],
    error: errors[name],
    onChange: (e) => {
      setValues((v) => ({ ...v, [name]: e.target.value }))
      setErrors((x) => ({ ...x, [name]: undefined }))
    },
  })

  const submit = async (event) => {
    event.preventDefault()
    const missing = {}
    if (values.name.trim().length < 2) missing.name = 'Please enter your name.'
    if (!values.phone.trim()) missing.phone = 'Please enter your phone number.'
    if (!values.date) missing.date = 'Please choose a date.'
    if (!values.time) missing.time = 'Please choose a time.'
    if (!values.consent) missing.consent = 'Please tick this so we may call you.'
    setErrors(missing)
    setFailure(null)
    if (Object.keys(missing).length > 0) return

    setSending(true)
    try {
      const { date, time, ...rest } = values
      const known = isLive && hasTreatments && treatments.some((t) => t.uuid === values.treatment_uuid)
      const response = await clinicSiteApi.book({ ...rest, treatment_uuid: known ? values.treatment_uuid : null, staff_uuid: values.staff_uuid || null, email: values.email || null, notes: values.notes || null, scheduled_at: `${date} ${time}` })
      setDone(response.message)
    } catch (error) {
      const list = error.response?.data?.errors
      if (list) {
        const flat = Object.fromEntries(Object.entries(list).map(([k, m]) => [k, m[0]]))
        setErrors({ ...flat, time: flat.scheduled_at })
      } else {
        setFailure(error.response?.status === 429 ? 'Too many requests. Please wait a minute and try again.' : (error.response?.data?.message ?? 'Your request could not be sent. Please check your connection and try again.'))
      }
    } finally {
      setSending(false)
    }
  }

  if (done) {
    return (
      <section className="px-5 py-24 text-center">
        <ClinicSeo title="Request sent" />
        <ClinicLogo layout="symbol" onDark={theme === 'dark'} className="mx-auto h-auto w-28" />
        <h1 className="font-display text-clinic-brand mt-6 text-3xl font-semibold tracking-[0.04em] sm:text-4xl">Request received</h1>
        <p className="mx-auto mt-4 max-w-md text-clinic-muted">{done}</p>
        <PrimaryLink to="/" className="mt-8">Back to the clinic</PrimaryLink>
      </section>
    )
  }

  return (
    <section className="mx-auto grid max-w-6xl gap-10 px-5 py-14 lg:grid-cols-[1fr_1.5fr] lg:px-8">
      <ClinicSeo title="Book a consultation" description={`Request an appointment at ${CLINIC_NAME}.`} />
      <div>
        <Eyebrow>Now booking</Eyebrow>
        <h1 className="font-display text-clinic-brand mt-3 text-3xl font-semibold tracking-[0.04em] sm:text-4xl">Book a consultation</h1>
        <p className="font-script mt-4 text-2xl leading-[1.15] font-medium italic">Your skin plan starts with a conversation.</p>
        <GoldenLine className="mt-5 w-16" />
        <p className="mt-4 leading-relaxed text-clinic-muted">Choose a time that suits you. We will call to confirm it.</p>
        {clinic.phone && <a href={`tel:${clinic.phone.replace(/[^\d+]/g, '')}`} className="text-clinic-brand mt-6 inline-flex items-center gap-2 font-semibold"><Phone size={17} /> {clinic.phone}</a>}
        {hours.length > 0 && <dl className="mt-8 divide-y divide-clinic-line text-sm">{hours.map(([day, label]) => <div key={day} className="flex justify-between py-2"><dt>{day}</dt><dd>{label}</dd></div>)}</dl>}
      </div>

      {clinic.online_booking ? (
        <form onSubmit={submit} noValidate className="grid gap-5 rounded-md border border-clinic-line bg-clinic-card p-6 shadow-[0_10px_40px_rgba(69,8,15,0.08)] sm:grid-cols-2 sm:p-8">
          <Field label="Your name *" autoComplete="name" {...bind('name')} />
          <Field label="Phone *" type="tel" autoComplete="tel" placeholder="03xx xxxxxxx" {...bind('phone')} />
          <Field label="Email" type="email" autoComplete="email" className="sm:col-span-2" {...bind('email')} />
          {isLive && hasTreatments && (
            <Field label="Treatment" as="select" className={team.length === 0 ? 'sm:col-span-2' : ''} {...bind('treatment_uuid')}>
              <option value="">Not sure: a consultation first</option>
              {treatments.map((t) => <option key={t.uuid} value={t.uuid}>{t.name}</option>)}
            </Field>
          )}
          {team.length > 0 && (
            <Field label="Doctor" as="select" {...bind('staff_uuid')}>
              <option value="">Any doctor</option>
              {team.map((p) => <option key={p.uuid} value={p.uuid}>{p.name}</option>)}
            </Field>
          )}
          <Field label="Date *" type="date" min={dates.min} max={dates.max} {...bind('date')} />
          <Field label="Time *" type="time" step="900" {...bind('time')} />
          <Field label="Anything we should know?" as="textarea" className="sm:col-span-2" maxLength={1000} {...bind('notes')} />
          {/* For bots only: people never see or reach it. */}
          <div aria-hidden="true" className="absolute -left-[9999px]"><label>Website<input tabIndex={-1} autoComplete="off" value={values.website} onChange={(e) => setValues((v) => ({ ...v, website: e.target.value }))} /></label></div>
          <div className="sm:col-span-2">
            <label className="flex items-start gap-3 text-sm text-clinic-muted">
              <input type="checkbox" className="accent-primary dark:accent-primary-light mt-0.5 h-4.5 w-4.5" checked={values.consent} onChange={(e) => { setValues((v) => ({ ...v, consent: e.target.checked })); setErrors((x) => ({ ...x, consent: undefined })) }} />
              I agree that the clinic may keep these details and call me about this appointment.
            </label>
            {errors.consent && <p className="text-clinic-danger mt-1 text-sm">{errors.consent}</p>}
          </div>
          {failure && <p role="alert" className="bg-error-tint text-error rounded-xl dark:bg-[#5e0f1f] dark:text-white p-4 text-sm sm:col-span-2">{failure}</p>}
          <button type="submit" disabled={sending} className="bg-primary hover:bg-primary-hover dark:ring-clinic-gold h-13 rounded-full py-3.5 font-semibold text-white dark:ring-1 transition-colors disabled:opacity-60 sm:col-span-2">{sending ? 'Sending…' : 'Request appointment'}</button>
        </form>
      ) : (
        <p className="rounded-md border border-clinic-line bg-clinic-card p-8">Online booking is switched off at the moment. Please call the clinic.</p>
      )}
    </section>
  )
}
