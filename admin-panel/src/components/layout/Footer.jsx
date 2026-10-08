import { useRole } from '@/hooks/useRole'

export function Footer() {
  const { isBranchAdmin } = useRole()

  return (
    <footer className="flex flex-col items-center justify-between gap-2 border-t border-gray-200 bg-white px-6 py-4 text-xs text-gray-500 sm:flex-row">
      <span>
        © {new Date().getFullYear()} Trending Nail Bar by Layb&apos;s. All rights reserved.
      </span>
      <span>{isBranchAdmin ? 'Branch Admin Panel' : 'Super Admin Panel'} v2.0.0</span>
    </footer>
  )
}
