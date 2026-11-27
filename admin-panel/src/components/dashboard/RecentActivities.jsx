import {
  Activity,
  CalendarPlus,
  CalendarX,
  CheckCircle2,
  UserPlus,
  Scissors,
  LogIn,
  Settings,
  Trash2,
  RotateCcw,
  ListChecks,
  FolderTree,
  UserCog,
  CalendarCheck,
  CalendarClock,
  UserRound,
  Star,
  DollarSign,
  Bell,
  Images,
  ImagePlus,
  Quote,
  Tag,
  Copy,
  ArrowUpDown,
  BadgePercent,
  Power,
  PowerOff,
  Ticket,
  Eye,
  EyeOff,
  MessageSquareReply,
  FileText,
  Layers,
  HelpCircle,
  FolderPlus,
  Upload,
  FileSpreadsheet,
  Receipt,
  Send,
} from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/ui/EmptyState'
import { formatRelative } from '@/utils/format'
import { cn } from '@/utils/cn'

// Keyed by the backend's dot-namespaced `action` strings; falls back to a
// generic dot so an unrecognised action still renders.
const ACTION_STYLES = {
  'booking.created': { icon: CalendarPlus, tone: 'bg-primary-tint text-primary' },
  'booking.updated': { icon: Settings, tone: 'bg-amber-50 text-amber-600' },
  'booking.approved': { icon: CheckCircle2, tone: 'bg-primary-tint text-primary' },
  'booking.rejected': { icon: CalendarX, tone: 'bg-red-50 text-red-600' },
  'booking.completed': { icon: CheckCircle2, tone: 'bg-green-50 text-green-600' },
  'booking.cancelled': { icon: CalendarX, tone: 'bg-red-50 text-red-600' },
  'booking.staff_assigned': { icon: UserCog, tone: 'bg-gray-100 text-gray-600' },
  'booking.payment_recorded': { icon: DollarSign, tone: 'bg-green-50 text-green-600' },
  'booking.reminder_sent': { icon: Bell, tone: 'bg-primary-tint text-primary' },
  'customer.created': { icon: UserPlus, tone: 'bg-primary-tint text-primary-hover' },
  'customer.updated': { icon: UserRound, tone: 'bg-amber-50 text-amber-600' },
  'customer.deleted': { icon: Trash2, tone: 'bg-red-50 text-red-600' },
  'customer.points_adjusted': { icon: DollarSign, tone: 'bg-primary-tint text-primary-hover' },
  'review.approved': { icon: Star, tone: 'bg-green-50 text-green-600' },
  'review.rejected': { icon: Star, tone: 'bg-red-50 text-red-600' },
  'review.hidden': { icon: EyeOff, tone: 'bg-gray-100 text-gray-600' },
  'review.replied': { icon: MessageSquareReply, tone: 'bg-primary-tint text-primary-hover' },
  'review.deleted': { icon: Trash2, tone: 'bg-red-50 text-red-600' },
  'review.restored': { icon: RotateCcw, tone: 'bg-green-50 text-green-600' },
  'staff.created': { icon: UserPlus, tone: 'bg-gray-100 text-gray-600' },
  'staff.updated': { icon: UserCog, tone: 'bg-amber-50 text-amber-600' },
  'staff.deleted': { icon: Trash2, tone: 'bg-red-50 text-red-600' },
  'staff.attendance_marked': { icon: CalendarCheck, tone: 'bg-primary-tint text-primary' },
  'staff.leave_requested': { icon: CalendarClock, tone: 'bg-primary-tint text-primary-hover' },
  'staff.leave_approved': { icon: CheckCircle2, tone: 'bg-green-50 text-green-600' },
  'staff.leave_rejected': { icon: CalendarX, tone: 'bg-red-50 text-red-600' },
  'service.created': { icon: Scissors, tone: 'bg-gray-100 text-gray-600' },
  'service.updated': { icon: Settings, tone: 'bg-amber-50 text-amber-600' },
  'service.deleted': { icon: Trash2, tone: 'bg-red-50 text-red-600' },
  'service.restored': { icon: RotateCcw, tone: 'bg-green-50 text-green-600' },
  'service.bulk_deleted': { icon: Trash2, tone: 'bg-red-50 text-red-600' },
  'service.bulk_status_updated': { icon: ListChecks, tone: 'bg-amber-50 text-amber-600' },
  'category.created': { icon: FolderTree, tone: 'bg-gray-100 text-gray-600' },
  'category.updated': { icon: Settings, tone: 'bg-amber-50 text-amber-600' },
  'category.deleted': { icon: Trash2, tone: 'bg-red-50 text-red-600' },
  'category.bulk_deleted': { icon: Trash2, tone: 'bg-red-50 text-red-600' },
  'profile.updated': { icon: Settings, tone: 'bg-gray-100 text-gray-600' },
  'auth.login': { icon: LogIn, tone: 'bg-gray-100 text-gray-600' },
  'gallery.created': { icon: Images, tone: 'bg-gray-100 text-gray-600' },
  'gallery.bulk_uploaded': { icon: ImagePlus, tone: 'bg-primary-tint text-primary-hover' },
  'gallery.updated': { icon: Settings, tone: 'bg-amber-50 text-amber-600' },
  'gallery.deleted': { icon: Trash2, tone: 'bg-red-50 text-red-600' },
  'gallery.restored': { icon: RotateCcw, tone: 'bg-green-50 text-green-600' },
  'testimonial.created': { icon: Quote, tone: 'bg-gray-100 text-gray-600' },
  'testimonial.updated': { icon: Settings, tone: 'bg-amber-50 text-amber-600' },
  'testimonial.approved': { icon: CheckCircle2, tone: 'bg-green-50 text-green-600' },
  'testimonial.rejected': { icon: CalendarX, tone: 'bg-red-50 text-red-600' },
  'testimonial.published': { icon: Eye, tone: 'bg-green-50 text-green-600' },
  'testimonial.unpublished': { icon: EyeOff, tone: 'bg-gray-100 text-gray-600' },
  'testimonial.reordered': { icon: ArrowUpDown, tone: 'bg-gray-100 text-gray-600' },
  'testimonial.deleted': { icon: Trash2, tone: 'bg-red-50 text-red-600' },
  'testimonial.restored': { icon: RotateCcw, tone: 'bg-green-50 text-green-600' },
  'pricing_plan.created': { icon: Tag, tone: 'bg-gray-100 text-gray-600' },
  'pricing_plan.updated': { icon: Settings, tone: 'bg-amber-50 text-amber-600' },
  'pricing_plan.deleted': { icon: Trash2, tone: 'bg-red-50 text-red-600' },
  'pricing_plan.restored': { icon: RotateCcw, tone: 'bg-green-50 text-green-600' },
  'pricing_plan.duplicated': { icon: Copy, tone: 'bg-primary-tint text-primary-hover' },
  'pricing_plan.reordered': { icon: ArrowUpDown, tone: 'bg-gray-100 text-gray-600' },
  'pricing_plan.bulk_deleted': { icon: Trash2, tone: 'bg-red-50 text-red-600' },
  'pricing_plan.bulk_status_updated': { icon: ListChecks, tone: 'bg-amber-50 text-amber-600' },
  'offer.created': { icon: BadgePercent, tone: 'bg-gray-100 text-gray-600' },
  'offer.updated': { icon: Settings, tone: 'bg-amber-50 text-amber-600' },
  'offer.deleted': { icon: Trash2, tone: 'bg-red-50 text-red-600' },
  'offer.restored': { icon: RotateCcw, tone: 'bg-green-50 text-green-600' },
  'offer.duplicated': { icon: Copy, tone: 'bg-primary-tint text-primary-hover' },
  'offer.activated': { icon: Power, tone: 'bg-green-50 text-green-600' },
  'offer.deactivated': { icon: PowerOff, tone: 'bg-red-50 text-red-600' },
  'coupon.created': { icon: Ticket, tone: 'bg-gray-100 text-gray-600' },
  'coupon.updated': { icon: Settings, tone: 'bg-amber-50 text-amber-600' },
  'coupon.deleted': { icon: Trash2, tone: 'bg-red-50 text-red-600' },
  'coupon.restored': { icon: RotateCcw, tone: 'bg-green-50 text-green-600' },
  'blog_post.created': { icon: FileText, tone: 'bg-gray-100 text-gray-600' },
  'blog_post.updated': { icon: Settings, tone: 'bg-amber-50 text-amber-600' },
  'blog_post.deleted': { icon: Trash2, tone: 'bg-red-50 text-red-600' },
  'blog_post.restored': { icon: RotateCcw, tone: 'bg-green-50 text-green-600' },
  'blog_post.reordered': { icon: ArrowUpDown, tone: 'bg-gray-100 text-gray-600' },
  'blog_category.created': { icon: Layers, tone: 'bg-gray-100 text-gray-600' },
  'blog_category.updated': { icon: Settings, tone: 'bg-amber-50 text-amber-600' },
  'blog_category.deleted': { icon: Trash2, tone: 'bg-red-50 text-red-600' },
  'blog_category.restored': { icon: RotateCcw, tone: 'bg-green-50 text-green-600' },
  'blog_tag.created': { icon: Tag, tone: 'bg-gray-100 text-gray-600' },
  'blog_tag.updated': { icon: Settings, tone: 'bg-amber-50 text-amber-600' },
  'blog_tag.deleted': { icon: Trash2, tone: 'bg-red-50 text-red-600' },
  'faq.created': { icon: HelpCircle, tone: 'bg-gray-100 text-gray-600' },
  'faq.updated': { icon: Settings, tone: 'bg-amber-50 text-amber-600' },
  'faq.deleted': { icon: Trash2, tone: 'bg-red-50 text-red-600' },
  'faq.restored': { icon: RotateCcw, tone: 'bg-green-50 text-green-600' },
  'faq.reordered': { icon: ArrowUpDown, tone: 'bg-gray-100 text-gray-600' },
  'gallery.reordered': { icon: ArrowUpDown, tone: 'bg-gray-100 text-gray-600' },
  'media.uploaded': { icon: Upload, tone: 'bg-primary-tint text-primary-hover' },
  'media.bulk_uploaded': { icon: Upload, tone: 'bg-primary-tint text-primary-hover' },
  'media.renamed': { icon: Settings, tone: 'bg-amber-50 text-amber-600' },
  'media.deleted': { icon: Trash2, tone: 'bg-red-50 text-red-600' },
  'media.restored': { icon: RotateCcw, tone: 'bg-green-50 text-green-600' },
  'media_folder.created': { icon: FolderPlus, tone: 'bg-gray-100 text-gray-600' },
  'media_folder.updated': { icon: Settings, tone: 'bg-amber-50 text-amber-600' },
  'media_folder.deleted': { icon: Trash2, tone: 'bg-red-50 text-red-600' },
  'invoice.created': { icon: FileSpreadsheet, tone: 'bg-gray-100 text-gray-600' },
  'invoice.updated': { icon: Settings, tone: 'bg-amber-50 text-amber-600' },
  'invoice.deleted': { icon: Trash2, tone: 'bg-red-50 text-red-600' },
  'invoice.restored': { icon: RotateCcw, tone: 'bg-green-50 text-green-600' },
  'invoice.sent': { icon: Send, tone: 'bg-primary-tint text-primary-hover' },
  'payment.recorded': { icon: DollarSign, tone: 'bg-green-50 text-green-600' },
  'payment.refunded': { icon: RotateCcw, tone: 'bg-red-50 text-red-600' },
  'expense.created': { icon: Receipt, tone: 'bg-gray-100 text-gray-600' },
  'expense.updated': { icon: Settings, tone: 'bg-amber-50 text-amber-600' },
  'expense.deleted': { icon: Trash2, tone: 'bg-red-50 text-red-600' },
  'expense.restored': { icon: RotateCcw, tone: 'bg-green-50 text-green-600' },
}

export function RecentActivities({ activities, isLoading }) {
  return (
    <Card className="h-full">
      <Card.Header>
        <Card.Title>Recent Activity</Card.Title>
      </Card.Header>
      <Card.Body>
        {isLoading ? (
          <div className="space-y-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex gap-3">
                <Skeleton className="h-8 w-8 rounded-lg" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-3 w-3/4" />
                  <Skeleton className="h-2.5 w-16" />
                </div>
              </div>
            ))}
          </div>
        ) : !activities?.length ? (
          <EmptyState icon={Activity} title="No activity yet" />
        ) : (
          <ul className="space-y-4">
            {activities.map((item) => {
              const { icon: Icon, tone } = ACTION_STYLES[item.action] ?? {
                icon: Activity,
                tone: 'bg-gray-100 text-gray-600',
              }

              return (
                <li key={item.uuid} className="flex gap-3">
                  <span className={cn('h-fit shrink-0 rounded-lg p-1.5', tone)}>
                    <Icon size={16} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-gray-800">{item.description}</p>
                    <p className="mt-0.5 text-xs text-gray-400">
                      {item.user?.name ? `${item.user.name} · ` : ''}
                      {formatRelative(item.created_at)}
                    </p>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Card.Body>
    </Card>
  )
}
