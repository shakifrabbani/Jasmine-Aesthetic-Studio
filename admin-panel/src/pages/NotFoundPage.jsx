import { Link } from 'react-router-dom'
import { ROUTES } from '@/constants/routes'

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gray-50 text-center">
      <p className="text-4xl font-semibold text-primary">404</p>
      <p className="mt-2 text-gray-600">Page not found</p>
      <Link to={ROUTES.DASHBOARD} className="mt-4 text-sm text-primary hover:underline">
        Back to dashboard
      </Link>
    </div>
  )
}
