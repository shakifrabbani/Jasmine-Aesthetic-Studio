import { Component } from 'react'
import { AlertTriangle } from 'lucide-react'
import { Button, EmptyState } from '@/components/ui'
import { env } from '@/config/env'

/**
 * Catches render errors anywhere below it so a bug in one section (bad
 * data reaching a card, a broken third-party embed, etc.) degrades to a
 * friendly fallback instead of white-screening the whole app. Must be a
 * class component — React has no hook equivalent for error boundaries.
 */
export class ErrorBoundary extends Component {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error, info) {
    if (env.isDev) {
      console.error('[ErrorBoundary]', error, info.componentStack)
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <EmptyState
          icon={AlertTriangle}
          as="h1"
          title="Something went wrong"
          description="We hit an unexpected error. Please refresh the page — if it keeps happening, let us know."
          action={
            <Button variant="secondary" onClick={() => window.location.reload()}>
              Refresh Page
            </Button>
          }
        />
      )
    }

    return this.props.children
  }
}
