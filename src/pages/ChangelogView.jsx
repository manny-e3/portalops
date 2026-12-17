import { SiteLayout } from '../components/site/SiteLayout'
import { Container, CtaBand, PageHero, Section } from '../components/site/ui'

// Real changes only, newest first. Add new entries at the top.
const RELEASES = [
  {
    date: '2026-12-17',
    entries: [
      { kind: 'New', title: 'A clearer website and a pricing page', text: 'The site now describes exactly what PortalOps does today. Pricing shows the same plans and limits the product enforces.' },
    ],
  },
  {
    date: '2026-12-16',
    entries: [
      {
        kind: 'New',
        title: 'Workspace settings that take effect',
        text: 'Admins can rename the workspace, cap deploys running at once, set a deploy time limit and a shorter log retention, protect production branches, roll back automatically when a deploy fails, require two-factor sign-in, and sign people out after inactivity.',
      },
      { kind: 'New', title: 'Pro subscriptions', text: 'Workspace admins can upgrade to Pro from the Billing page, pay through Paystack, and manage or cancel the subscription.' },
      { kind: 'New', title: 'Plans and a 14-day trial', text: 'New workspaces start on a trial, then Free. Your plan, its limits and what you use are shown in the workspace.' },
      {
        kind: 'New',
        title: 'Read-only support access',
        text: 'When our support team needs to see your workspace, they open it read-only for a limited time with a written reason. Your admins are emailed, and it shows in your audit log.',
      },
      { kind: 'New', title: 'Two-factor sign-in', text: 'Turn on authenticator-app codes in your profile, with one-time recovery codes.' },
      { kind: 'New', title: 'API tokens for CI', text: 'Create read-only or deploy tokens in Settings to start deploys from GitHub Actions or any CI. Tokens are shown once and stored only as a hash.' },
      { kind: 'New', title: 'Slack, Teams and Discord alerts', text: 'Get deploy started, succeeded and failed messages in your team chat.' },
      { kind: 'New', title: 'Retry, compare and delivery metrics', text: 'Retry a failed deploy, compare two deploys, and see deploy frequency, failure rate and recovery time.' },
      { kind: 'New', title: 'Announcements', text: 'Notices about maintenance or changes now appear in the app.' },
      {
        kind: 'Removed',
        title: 'Simulated screens',
        text: 'Screens that showed sample data instead of real data were removed or replaced, including a terminal, a telemetry panel and settings that didn’t save.',
      },
    ],
  },
]

const fmt = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })

const KIND_STYLE = {
  New: 'text-[#00DF8F] border-[#00DF8F]/30 bg-[#00DF8F]/[0.07]',
  Improved: 'text-sky-300 border-sky-400/30 bg-sky-400/[0.07]',
  Fixed: 'text-amber-300 border-amber-400/30 bg-amber-400/[0.07]',
  Removed: 'text-zinc-300 border-white/15 bg-white/[0.04]',
}

export function ChangelogView() {
  return (
    <SiteLayout title="Changelog">
      <PageHero eyebrow="Changelog" title="What’s new in PortalOps." lead="Every change people can see, newest first." />
      <Section>
        <Container narrow>
          <ol className="space-y-16">
            {RELEASES.map((r) => (
              <li key={r.date} className="grid md:grid-cols-[170px_1fr] gap-4 md:gap-10">
                <h2 className="md:pt-0.5">
                  <time dateTime={r.date} className="text-[14px] font-medium text-zinc-400 md:sticky md:top-24">
                    {fmt(r.date)}
                  </time>
                </h2>
                <ul className="space-y-8 md:border-l md:border-white/[0.08] md:pl-10">
                  {r.entries.map((e) => (
                    <li key={e.title}>
                      <div className="flex flex-wrap items-center gap-3">
                        <span className={`px-2 py-0.5 rounded-md border text-[12px] font-medium ${KIND_STYLE[e.kind]}`}>{e.kind}</span>
                        <h3 className="text-[17px] font-semibold text-white">{e.title}</h3>
                      </div>
                      <p className="mt-2.5 text-[15px] leading-relaxed text-zinc-400">{e.text}</p>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </Container>
      </Section>
      <CtaBand title="Try the latest version on your own server." />
    </SiteLayout>
  )
}
