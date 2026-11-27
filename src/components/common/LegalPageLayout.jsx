import { Container } from '@/components/ui'

/**
 * Shared shell for static legal pages (Privacy, Terms) — title, "last
 * updated" date, and a consistent prose layout for their section content.
 * @param {string} title
 * @param {string} lastUpdated e.g. "August 4, 2026"
 * @param {{ heading: string, body: import('react').ReactNode }[]} sections
 */
export function LegalPageLayout({ title, lastUpdated, sections }) {
  return (
    <section className="bg-background-alt py-24">
      <Container>
        <div className="mx-auto max-w-3xl">
          <h1 className="font-display text-4xl font-semibold xl:text-5xl">{title}</h1>
          <p className="mt-3 text-sm text-neutral-500">Last updated: {lastUpdated}</p>

          <div className="mt-12 flex flex-col gap-10">
            {sections.map((section) => (
              <div key={section.heading}>
                <h2 className="text-xl font-semibold">{section.heading}</h2>
                <div className="mt-3 flex flex-col gap-3 text-neutral-600">{section.body}</div>
              </div>
            ))}
          </div>
        </div>
      </Container>
    </section>
  )
}
