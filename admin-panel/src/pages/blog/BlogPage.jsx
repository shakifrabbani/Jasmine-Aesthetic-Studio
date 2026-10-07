import { useState } from 'react'
import { Tabs } from '@/components/ui'
import { BlogDashboardPage } from './BlogDashboardPage'
import { BlogPostsListPage } from './BlogPostsListPage'
import { BlogCategoriesListPage } from './BlogCategoriesListPage'

const TABS = [
  { value: 'dashboard', label: 'Dashboard' },
  { value: 'posts', label: 'Posts' },
  { value: 'categories', label: 'Categories' },
]

/**
 * "Blog" nav item — Blog Dashboard, Posts, and Categories merged into one
 * tab, each page's own component untouched, just switched via the tab strip
 * instead of three separate nav items.
 */
export function BlogPage() {
  const [tab, setTab] = useState('dashboard')

  return (
    <div className="space-y-6">
      <Tabs tabs={TABS} active={tab} onChange={setTab} />
      {tab === 'dashboard' && <BlogDashboardPage onNavigateToTab={setTab} />}
      {tab === 'posts' && <BlogPostsListPage />}
      {tab === 'categories' && <BlogCategoriesListPage />}
    </div>
  )
}
