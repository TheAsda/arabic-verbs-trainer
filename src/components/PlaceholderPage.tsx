interface PlaceholderPageProps {
  /** Russian page title, e.g. «Тренировка». */
  title: string
  /** Short Russian description of what will live on this page. */
  description?: string
  /**
   * Optional Arabic sample rendered with the `.ar` typography utilities so
   * the font stack and bidi isolation are verifiable before the real pages
   * land. Must stay a bare vocalized Arabic string.
   */
  arabicSample?: string
}

/**
 * Simple reusable stand-in page for routes that later tickets will fill in
 * (ticket 11 scaffold). Keep it navigable and styled with the design tokens.
 */
export function PlaceholderPage({ title, description, arabicSample }: PlaceholderPageProps) {
  return (
    <section className="rounded-2xl border border-border bg-surface p-6 sm:p-8">
      <h1 className="text-2xl font-bold tracking-tight text-ink">{title}</h1>
      {description ? <p className="mt-2 max-w-prose text-sm text-ink-muted">{description}</p> : null}
      {arabicSample ? (
        <p dir="rtl" lang="ar" className="ar ar-prompt mt-6 text-ink">
          {arabicSample}
        </p>
      ) : null}
      <p className="mt-6 inline-flex items-center rounded-full bg-surface-muted px-3 py-1.5 text-xs font-medium text-ink-muted">
        Раздел в разработке
      </p>
    </section>
  )
}
