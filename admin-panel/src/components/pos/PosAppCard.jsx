import { Download } from 'lucide-react'
import { Card } from '@/components/ui'
import { BrandLogo } from '@/components/brand/BrandMark'
import { usePosApp } from '@/hooks/useMyBranch'

/**
 * Download the POS desktop app, then give each till a POS login. A till
 * signs in once with its login and stays signed in; switching the login off,
 * resetting its password or deleting it signs that till out straight away.
 */
export function PosAppCard({ isSuperAdmin, fromClinic = false }) {
  const { data: app, isLoading } = usePosApp()

  return (
    <Card>
      <Card.Body className="flex flex-col gap-5 lg:flex-row lg:items-center">
        <div className="flex items-start gap-4 lg:flex-1">
          {/* The app's own icon — the same logo badge the installer and taskbar show. */}
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary shadow-sm">
            <BrandLogo surface="dark" className="h-8" />
          </span>
          <div className="min-w-0">
            <p className="text-base font-semibold text-gray-900">Jasmine POS — desktop app</p>
            <p className="mt-0.5 text-sm text-gray-500">
              One app for the Aesthetic Studio and the Skin Clinic ·{' '}
              {app?.version ? `Version ${app.version} · ` : ''}
              {app?.platform ?? 'Windows'}
            </p>
            <ol className="mt-3 space-y-1 text-sm text-gray-600">
              <li>
                <span className="font-semibold text-gray-800">1.</span> Download and install it on {isSuperAdmin ? 'the branch' : 'your branch'}&apos;s counter computer.
              </li>
              <li>
                <span className="font-semibold text-gray-800">2.</span>{' '}
                {fromClinic ? (
                  <>Create a POS login under <strong>Aesthetic Studio → POS Logins</strong> and tick &ldquo;Skin Clinic&rdquo; on it.</>
                ) : (
                  <>Create a POS login below{isSuperAdmin ? ' for that branch; tick “Skin Clinic” on it to bill the clinic too' : ''}.</>
                )}
              </li>
              <li>
                <span className="font-semibold text-gray-800">3.</span> Sign in on the till <strong>once</strong> — it stays signed in until you switch the login off.
              </li>
            </ol>
          </div>
        </div>
        <div className="shrink-0">
          {app?.available ? (
            <a
              href={app.download_url}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-primary-hover"
            >
              <Download size={18} /> Download POS app
            </a>
          ) : (
            <p className="max-w-xs text-sm text-gray-500">{isLoading ? 'Checking for the latest version…' : 'The download link isn’t set up yet — ask the Super Admin.'}</p>
          )}
        </div>
      </Card.Body>
    </Card>
  )
}
