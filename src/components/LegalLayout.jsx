// Frame for the Terms and Privacy pages: site nav and footer, a header with the dates, an
// on-page contents list, and a readable column of text.
import { Link } from 'react-router-dom'
import { SiteLayout } from './site/SiteLayout'
import { Container, PageHero } from './site/ui'

/** Body text styles for legal sections (headings, paragraphs, lists, tables, links). */
export const prose =
  'text-[15.5px] leading-[1.75] text-zinc-300 [&_p]:mt-4 [&_p:first-child]:mt-0 [&_ul]:mt-4 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-2 [&_li]:pl-1 [&_strong]:text-white [&_strong]:font-semibold [&_a]:text-[#00DF8F] [&_a:hover]:underline [&_code]:font-mono [&_code]:text-[0.9em] [&_code]:text-zinc-200'

export function LegalSection({ id, number, title, children }) {
  return (
    <section id={id} className="scroll-mt-24 pt-10 first:pt-0">
      <h2 className="text-[21px] font-semibold tracking-tight text-white flex items-baseline gap-3">
        <span className="font-mono text-[14px] text-[#00DF8F]/80 w-6 shrink-0">{String(number).padStart(2, '0')}</span>
        <span>{title}</span>
      </h2>
      <div className={`mt-4 pl-9 ${prose}`}>{children}</div>
    </section>
  )
}

/** A short note inside a section, for emphasis (e.g. what happens on a policy violation). */
export function LegalNote({ tone = 'neutral', children }) {
  const tones = {
    neutral: 'border-white/[0.08] bg-white/[0.02] text-zinc-300',
    warning: 'border-amber-400/25 bg-amber-400/[0.06] text-amber-200',
  }
  return <div className={`mt-5 p-4 rounded-xl border text-[14.5px] leading-relaxed ${tones[tone]}`}>{children}</div>
}

export function LegalLayout({ title, eyebrow, lead, meta, sections, related, children }) {
  return (
    <SiteLayout title={title}>
      <PageHero eyebrow={eyebrow} title={title} lead={lead}>
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-[14px] text-zinc-500">
          {meta.map((m) => (
            <span key={m}>{m}</span>
          ))}
        </div>
      </PageHero>

      <Container className="py-14 sm:py-16 grid lg:grid-cols-[220px_minmax(0,1fr)] gap-10 lg:gap-16">
        <nav aria-label="On this page" className="lg:sticky lg:top-24 self-start">
          <div className="text-[13px] font-semibold text-zinc-200">On this page</div>
          <ol className="mt-4 space-y-2.5 text-[14px] border-l border-white/[0.08]">
            {sections.map((s, i) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="block -ml-px pl-4 border-l border-transparent text-zinc-500 hover:text-white hover:border-[#00DF8F] transition-colors">
                  {i + 1}. {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <article className="max-w-[720px] divide-y divide-white/[0.06] [&>section]:pb-10">
          {children}
          {related && (
            <div className="pt-10 flex flex-wrap gap-x-6 gap-y-3 text-[14.5px]">
              {related.map(([to, label]) => (
                <Link key={to} to={to} className="text-[#00DF8F] hover:underline">
                  {label} →
                </Link>
              ))}
            </div>
          )}
        </article>
      </Container>
    </SiteLayout>
  )
}
