import { Link } from 'react-router-dom'
import { FileText, CheckCircle2, PenLine, Clock, Star, FolderTree, Tag, HelpCircle, Plus, ImageOff } from 'lucide-react'
import { Card, Badge, EmptyState, Skeleton } from '@/components/ui'
import { StatCard } from '@/components/dashboard/StatCard'
import { useBlogPostsList } from '@/hooks/useBlogPosts'
import { useBlogCategoriesList } from '@/hooks/useBlogCategories'
import { useAllBlogTags } from '@/hooks/useBlogTags'
import { useFaqsList } from '@/hooks/useFaqs'
import { ROUTES } from '@/constants/routes'
import { formatDate } from '@/utils/format'

const STATUS_VARIANT = { draft: 'default', published: 'success', scheduled: 'info' }

/**
 * @param {(tab: 'posts'|'categories') => void} [onNavigateToTab] set when
 *   rendered inside BlogPage's tab switcher (its only home now — Posts and
 *   Categories no longer have their own routes) — used instead of a real
 *   Link for the four in-page shortcuts that used to point at those routes.
 */
export function BlogDashboardPage({ onNavigateToTab }) {
  const total = useBlogPostsList({ per_page: 1 })
  const published = useBlogPostsList({ per_page: 1, 'filter[status]': 'published' })
  const draft = useBlogPostsList({ per_page: 1, 'filter[status]': 'draft' })
  const scheduled = useBlogPostsList({ per_page: 1, 'filter[status]': 'scheduled' })
  const featured = useBlogPostsList({ per_page: 1, 'filter[is_featured]': 1 })
  const categories = useBlogCategoriesList({ per_page: 1 })
  const tags = useAllBlogTags()
  const faqs = useFaqsList({ per_page: 1 })
  const recent = useBlogPostsList({ per_page: 5 })

  const isLoading = total.isLoading

  const cards = [
    { label: 'Total Posts', value: total.data?.meta?.total ?? 0, icon: FileText, tone: 'primary' },
    { label: 'Published', value: published.data?.meta?.total ?? 0, icon: CheckCircle2, tone: 'green' },
    { label: 'Drafts', value: draft.data?.meta?.total ?? 0, icon: PenLine, tone: 'gray' },
    { label: 'Scheduled', value: scheduled.data?.meta?.total ?? 0, icon: Clock, tone: 'amber' },
    { label: 'Featured', value: featured.data?.meta?.total ?? 0, icon: Star, tone: 'primary' },
    { label: 'Categories', value: categories.data?.meta?.total ?? 0, icon: FolderTree, tone: 'blue' },
    { label: 'Tags', value: tags.data?.length ?? 0, icon: Tag, tone: 'gray' },
    { label: 'FAQs', value: faqs.data?.meta?.total ?? 0, icon: HelpCircle, tone: 'blue' },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Blog Dashboard</h1>
          <p className="mt-1 text-sm text-gray-500">Overview of your blog content</p>
        </div>
        <button
          type="button"
          onClick={() => onNavigateToTab?.('posts')}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover"
        >
          <Plus size={16} /> New Post
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card, i) => (
          <StatCard key={card.label} {...card} isLoading={isLoading} index={i} />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <Card.Header className="flex items-center justify-between">
            <Card.Title>Recent Posts</Card.Title>
            <button
              type="button"
              onClick={() => onNavigateToTab?.('posts')}
              className="text-sm font-medium text-primary hover:text-primary-hover"
            >
              View all
            </button>
          </Card.Header>
          <Card.Body>
            {recent.isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : !recent.data?.data?.length ? (
              <EmptyState icon={FileText} title="No posts yet" description="Write your first blog post to get started." />
            ) : (
              <ul className="divide-y divide-gray-100">
                {recent.data.data.map((post) => (
                  <li key={post.uuid} className="flex items-center gap-3 py-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gray-100">
                      {post.featured_image_url ? (
                        <img src={post.featured_image_url} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <ImageOff size={16} className="text-gray-300" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-gray-900">{post.title}</p>
                      <p className="text-xs text-gray-400">
                        {post.category?.name ?? 'Uncategorized'} · {formatDate(post.created_at)}
                      </p>
                    </div>
                    <Badge variant={STATUS_VARIANT[post.status]}>{post.status}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card.Body>
        </Card>

        <Card>
          <Card.Header>
            <Card.Title>Quick Links</Card.Title>
          </Card.Header>
          <Card.Body className="space-y-2">
            <button
              type="button"
              onClick={() => onNavigateToTab?.('posts')}
              className="block w-full rounded-lg border border-gray-200 px-3 py-2.5 text-left text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Manage Posts
            </button>
            <button
              type="button"
              onClick={() => onNavigateToTab?.('categories')}
              className="block w-full rounded-lg border border-gray-200 px-3 py-2.5 text-left text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Manage Categories
            </button>
            <Link to={ROUTES.FAQS} className="block rounded-lg border border-gray-200 px-3 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50">
              Manage FAQs
            </Link>
            <Link to={ROUTES.GALLERY} className="block rounded-lg border border-gray-200 px-3 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50">
              Manage Gallery
            </Link>
            <Link to={ROUTES.MEDIA_LIBRARY} className="block rounded-lg border border-gray-200 px-3 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50">
              Media Library
            </Link>
          </Card.Body>
        </Card>
      </div>
    </div>
  )
}
