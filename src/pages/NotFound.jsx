import { SearchX } from 'lucide-react'
import { Button, EmptyState } from '@/components/ui'
import { Seo } from '@/components/seo'
import { ROUTES } from '@/constants/routes'

export default function NotFound() {
  return (
    <>
      <Seo title="Page Not Found" noindex />
      <EmptyState
        icon={SearchX}
        as="h1"
        title="404 — Page not found"
        description="This page doesn't exist."
        action={
          <Button to={ROUTES.HOME} variant="secondary">
            Back to Home
          </Button>
        }
      />
    </>
  )
}
