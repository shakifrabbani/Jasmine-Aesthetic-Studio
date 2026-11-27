import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowRight, BarChart3, CalendarCheck2, CalendarDays, ChartPie, CircleDollarSign, FileText, Gift, History, PackageOpen, Sparkles, Star, Stethoscope, TriangleAlert, UserRound, Users } from 'lucide-react'
import bannerArt from '@/assets/clinic/banner.webp'
import symbolCrimson from '@/assets/clinic/logo-symbol-crimson.svg'
import lotusPattern from '@/assets/clinic/lotus-pattern.svg'
import { ClinicLockup } from '@/components/clinic/ClinicLayout'
import { StatusBadge } from '@/components/clinic/ClinicCells'
import { words } from '@/utils/words'
import { Alert, Skeleton } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'
import { useClinicAccess, useClinicDashboard } from '@/hooks/useClinic'
import { clinicPath } from '@/constants/clinic'
import { formatCurrency, formatNumber, formatRelative } from '@/utils/format'
import { cn } from '@/utils/cn'

const CARD = 'rounded-2xl border border-clinic-line bg-white shadow-[0_2px_14px_rgba(69,8,15,0.06)]'
// Recharts writes these into SVG attributes, so they are literals of the clinic tokens.
const PIE = { completed: '#7e0f1b', confirmed: '#d2ac67', pending: '#efddb4', cancelled: '#45080f', no_show: '#ebcfc9', rescheduled: '#b26f76' }

function Panel({ icon: Icon, title, action, className, children }) {
  return (
    <section className={cn(CARD, 'flex flex-col p-4 sm:p-5', className)}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2.5 text-sm font-semibold text-gray-900">
          {Icon && <Icon size={18} className="text-primary" />}
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}

const ViewAll = ({ to }) => (
  <Link to={to} className="flex shrink-0 items-center gap-1 text-sm font-medium text-primary hover:underline">
    View All <ArrowRight size={13} />
  </Link>
)

function Trend({ value, large }) {
  if (value === null || value === undefined) return null
  return (
    <span className={cn('inline-flex rounded-full px-2 py-0.5 font-medium', large ? 'text-sm' : 'text-xs', value >= 0 ? 'bg-[#d5ead5] text-[#2e6b34]' : 'bg-[#fae0d4] text-[#9a3412]')}>
      {value >= 0 ? '↑' : '↓'} {Math.abs(value)}%
    </span>
  )
}

function StatCard({ icon: Icon, label, card, format = formatNumber, to, warn }) {
  if (!card) return null
  return (
    <Link to={to} className={cn(CARD, 'relative block overflow-hidden p-4 transition-shadow hover:shadow-[0_6px_20px_rgba(69,8,15,0.12)]')}>
      <svg aria-hidden viewBox="0 0 200 70" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-14 w-full text-[#ebcfc9]/45">
        <path d="M0 70 C60 66 90 52 120 40 C150 26 170 34 200 16 L200 70 Z" fill="currentColor" />
      </svg>
      {warn && card.value > 0 && <TriangleAlert size={17} className="absolute top-4 right-4 text-[#d97706]" aria-label="Needs attention" />}
      <Icon size={26} className="relative text-primary" />
      <p className="relative mt-3 text-xl font-semibold text-gray-900">{format(card.value)}</p>
      <p className="relative mt-0.5 text-sm text-gray-500">{label}</p>
      <div className="relative mt-2 min-h-5">
        <Trend value={card.trend} />
      </div>
    </Link>
  )
}

function Banner({ name, clinic }) {
  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })
  return (
    <section className="relative flex min-h-48 items-center overflow-hidden rounded-2xl bg-linear-to-r from-[#ebcfc9] via-[#f5e6dc] to-[#ebcfc9] px-6 py-8 sm:px-8">
      <img src={symbolCrimson} alt="" width="400" height="265" className="absolute top-1/2 left-6 hidden h-36 w-auto -translate-y-1/2 opacity-10 xl:block" />
      <img src={bannerArt} alt="" className="absolute inset-y-0 right-0 hidden h-full w-auto object-cover [mask-image:linear-gradient(to_right,transparent,#000_28%)] md:block" />
      <div className="relative max-w-lg xl:ml-60">
        <h1 className="font-display text-2xl font-semibold tracking-[0.03em] text-primary">Welcome back, {name}!</h1>
        <p className="mt-2 text-sm text-gray-800">Here&apos;s what&apos;s happening at {clinic ?? 'the clinic'} today.</p>
        <p className="mt-4 inline-flex items-center gap-2.5 rounded-xl bg-primary px-4 py-2 text-sm text-white">
          <CalendarDays size={16} /> {today}
        </p>
      </div>
    </section>
  )
}

function RevenuePanel({ revenue, range, onRange, className }) {
  if (!revenue) return null
  return (
    <Panel
      icon={BarChart3}
      title="Revenue Overview"
      className={className}
      action={
        <select value={range} onChange={(e) => onRange(e.target.value)} aria-label="Period" className="rounded-lg border border-clinic-line bg-white px-2.5 py-1.5 text-sm text-gray-800 focus:border-primary focus:outline-none">
          <option value="month">This Month</option>
          <option value="week">This Week</option>
        </select>
      }
    >
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <p className="text-2xl font-semibold text-gray-900">{formatCurrency(revenue.total)}</p>
        <Trend value={revenue.trend} large />
      </div>
      <p className="text-sm text-gray-600">Total received</p>
      <div className="mt-3 min-h-52 flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={revenue.series} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="clinicRevenue" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#7e0f1b" stopOpacity={0.4} />
                <stop offset="100%" stopColor="#7e0f1b" stopOpacity={0.05} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#f0e6d4" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#5e545a' }} axisLine={false} tickLine={false} minTickGap={28} />
            <YAxis tick={{ fontSize: 12, fill: '#5e545a' }} axisLine={false} tickLine={false} width={46} tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : v)} />
            <Tooltip formatter={(v) => [formatCurrency(v), 'Received']} contentStyle={{ background: '#7e0f1b', border: 0, borderRadius: 10, color: '#fff', fontSize: 12 }} itemStyle={{ color: '#fff' }} labelStyle={{ color: '#efddb4' }} />
            <Area type="monotone" dataKey="amount" stroke="#7e0f1b" strokeWidth={2} fill="url(#clinicRevenue)" dot={{ r: 3, fill: '#7e0f1b', strokeWidth: 0 }} activeDot={{ r: 5 }} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  )
}

function AppointmentStats({ stats, className }) {
  if (!stats) return null
  const data = Object.entries(stats.by_status).filter(([, n]) => n > 0).map(([status, value]) => ({ status, value }))
  const share = (n) => Math.round((n / stats.total) * 100)
  return (
    <Panel icon={ChartPie} title="Appointment Statistics" className={className}>
      {stats.total === 0 ? (
        <p className="flex flex-1 items-center justify-center py-12 text-sm text-gray-500">No appointments in this period yet.</p>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 pt-3 sm:flex-row">
          <div className="relative h-44 w-44 shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data} dataKey="value" nameKey="status" innerRadius="62%" outerRadius="100%" startAngle={90} endAngle={-270} stroke="#ffffff" isAnimationActive={false}>
                  {data.map((d) => <Cell key={d.status} fill={PIE[d.status]} />)}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <p className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-2xl font-semibold text-gray-900">{share(stats.by_status.completed)}%</span>
              <span className="text-xs text-gray-600">Completed</span>
            </p>
          </div>
          <ul className="w-full space-y-2.5 text-sm">
            {data.map((d) => (
              <li key={d.status} className="flex items-center gap-2.5">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: PIE[d.status] }} />
                <span className="flex-1 text-gray-800">{words(d.status)}</span>
                <span className="font-semibold text-gray-900">{share(d.value)}%</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Panel>
  )
}

function Upcoming({ appointments, className }) {
  if (!appointments) return null
  return (
    <Panel title="Upcoming Appointments" action={<ViewAll to={clinicPath('appointments')} />} className={className}>
      {appointments.length === 0 && <p className="py-12 text-center text-sm text-gray-500">Nothing booked ahead.</p>}
      <ol className="mt-3 space-y-4">
        {appointments.map((a) => {
          const at = new Date(a.scheduled_at)
          const sameDay = at.toDateString() === new Date().toDateString()
          return (
            <li key={a.uuid} className="flex items-start gap-3 border-l border-clinic-gold pl-3">
              <span className="-ml-[17px] mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold text-primary">{a.patient?.name?.[0] ?? '?'}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-gray-900">
                  {!sameDay && `${at.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}, `}
                  {at.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })} – {a.treatment?.name ?? words(a.type)}
                </span>
                <span className="mt-0.5 block text-xs text-gray-500">{[a.patient?.name, a.staff?.name].filter(Boolean).join(' • ')}</span>
                <span className="mt-1.5 block"><StatusBadge status={a.status} /></span>
              </span>
            </li>
          )
        })}
      </ol>
    </Panel>
  )
}

function Popular({ treatments, className }) {
  if (!treatments) return null
  return (
    <Panel icon={Star} title="Popular Treatments" className={className}>
      {treatments.length === 0 ? (
        <p className="py-12 text-center text-sm text-gray-500">Treatments appear here once they are billed or done.</p>
      ) : (
        <ul className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {treatments.map((t) => (
            <li key={t.name}>
              <span className="flex aspect-[6/5] items-center justify-center overflow-hidden rounded-xl bg-linear-to-br from-[#f0ddd8] to-[#efddb4] text-primary">
                {t.image_url ? <img src={t.image_url} alt="" className="h-full w-full object-cover" /> : <Sparkles size={26} strokeWidth={1.4} />}
              </span>
              <p className="mt-2 line-clamp-2 text-sm font-medium text-gray-900">{t.name}</p>
              <p className="text-xs text-primary">{t.share}%</p>
              <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[#f0ddd8]">
                <span className="block h-full rounded-full bg-primary" style={{ width: `${t.share}%` }} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

const ACTIVITY_ICON = { appointments: CalendarCheck2, billing: CircleDollarSign, patients: UserRound, sessions: Sparkles, consultations: Stethoscope, products: PackageOpen }

function Activity({ items, canAudit, className }) {
  return (
    <Panel icon={History} title="Recent Activity" action={canAudit && <ViewAll to={clinicPath('audit')} />} className={className}>
      {items.length === 0 && <p className="py-12 text-center text-sm text-gray-500">Nothing yet.</p>}
      <ul className="mt-3 space-y-3.5">
        {items.map((a, i) => {
          const Icon = ACTIVITY_ICON[a.module] ?? FileText
          return (
            <li key={i} className="flex items-center gap-3 text-sm">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-white"><Icon size={13} /></span>
              <span className="min-w-0 flex-1 line-clamp-2 text-gray-800">{a.description}</span>
              <span className="shrink-0 text-xs text-gray-500">{formatRelative(a.created_at)}</span>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}

export function ClinicDashboardPage() {
  const { user } = useAuth()
  const { can, clinic } = useClinicAccess()
  const [range, setRange] = useState('month')
  const { data, isLoading, isError } = useClinicDashboard(range)

  if (isError) return <Alert variant="danger">The dashboard could not be loaded. Please try again.</Alert>
  const cards = data?.cards

  return (
    <div className="space-y-4">
      <Banner name={user?.name ?? ''} clinic={clinic?.name} />
      {isLoading ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 2xl:grid-cols-6">
          {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-36 rounded-2xl" />)}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 2xl:grid-cols-6">
            <StatCard icon={Users} label="Total Patients" card={cards.patients} to={clinicPath('patients')} />
            <StatCard icon={CalendarDays} label="Today's Appointments" card={cards.appointments} to={clinicPath('appointments')} />
            <StatCard icon={Stethoscope} label="Completed Consultations" card={cards.consultations} to={clinicPath('consultations')} />
            <StatCard icon={CircleDollarSign} label="Today's Revenue" card={cards.revenue_today} format={formatCurrency} to={clinicPath('payments')} />
            <StatCard icon={Gift} label="Active Packages" card={cards.packages} to={clinicPath('patient-packages')} />
            <StatCard icon={PackageOpen} label="Low Stock Products" card={cards.low_stock} to={clinicPath('inventory')} warn />
          </div>
          {data.follow_ups_due > 0 && (
            <Alert variant="warning">
              {data.follow_ups_due} follow-up{data.follow_ups_due === 1 ? ' is' : 's are'} due. <Link to={clinicPath('follow-ups')} className="font-semibold underline">Open follow-ups</Link>
            </Alert>
          )}
          <div className="grid gap-4 xl:grid-cols-12">
            <RevenuePanel revenue={data.revenue} range={range} onRange={setRange} className="xl:col-span-5" />
            <AppointmentStats stats={data.appointment_stats} className="xl:col-span-4" />
            <Upcoming appointments={data.upcoming} className="xl:col-span-3" />
          </div>
          <div className="grid gap-4 xl:grid-cols-12">
            <Popular treatments={data.popular} className="xl:col-span-5" />
            <Activity items={data.activity} canAudit={can('audit')} className="xl:col-span-4" />
            <section className="flex flex-col items-center justify-center relative overflow-hidden rounded-2xl bg-linear-to-br from-[#7e0f1b] to-[#45080f] p-6 text-center xl:col-span-3">
              <span aria-hidden="true" className="absolute inset-0 opacity-55" style={{ backgroundImage: `url("${lotusPattern}")` }} />
              <ClinicLockup className="relative w-44" />
              <p className="font-clinic relative mt-4 text-2xl leading-tight text-[#faf5ec] italic">Where Science Meets Radiance</p>
            </section>
          </div>
        </>
      )}
    </div>
  )
}
