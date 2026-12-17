import {
  Activity,
  BellRing,
  Bot,
  Boxes,
  CalendarX2,
  Database,
  FileText,
  GitBranch,
  GitPullRequestArrow,
  History,
  KeyRound,
  ListChecks,
  RotateCcw,
  ScrollText,
  ShieldCheck,
  SlidersHorizontal,
  Terminal,
  Timer,
  UserCog,
  Webhook,
} from 'lucide-react'
import { SiteLayout } from '../components/site/SiteLayout'
import { ButtonLink, CodeWindow, Container, CtaBand, Feature, PageHero, Section, SectionHeading } from '../components/site/ui'

// Every item here is something the API does today (see api/README.md).
const AREAS = [
  {
    id: 'deploying',
    eyebrow: 'Deploying',
    title: 'The same steps on every deploy.',
    lead: 'PortalOps connects to your server over SSH, fetches the exact commit, writes the environment and runs your commands. There is no agent to install.',
    features: [
      { icon: GitBranch, title: 'Exact commits from Git', text: 'Each deploy fetches the branch and resets the target folder to one commit, so what runs is what you picked.' },
      { icon: Boxes, title: 'Stack detection', text: 'Laravel and PHP apps get Composer dependencies, storage permissions and routing. Single-page apps get client-side routing set up. See Servers & stacks.' },
      { icon: Terminal, title: 'Pre- and post-deploy commands', text: 'Run your own build, migrations or cache clears before and after the code changes, per target.' },
      { icon: Activity, title: 'Live logs', text: 'Every line the server prints streams to the console while the deploy runs, and the full log is kept afterwards.' },
      { icon: SlidersHorizontal, title: 'Targets per project', text: 'Staging, Production or anything else: each target has its own server, folder, branch and environment variables.' },
      { icon: Timer, title: 'Queues and limits', text: 'One deploy at a time per target. Admins can cap deploys running at once and set a time limit after which a deploy is stopped.' },
    ],
  },
  {
    id: 'safety',
    eyebrow: 'Safety & rollback',
    title: 'Mistakes are cheap to undo.',
    lead: 'Rules your admins set stop risky deploys before they start, and getting back to the last good version takes one click.',
    features: [
      { icon: RotateCcw, title: 'Rollback', text: 'Redeploy any earlier successful commit on a target. A rollback is a normal deploy, with its own log and audit entry.' },
      { icon: History, title: 'Automatic rollback', text: 'Optionally, when a deploy fails, PortalOps redeploys the target’s last successful commit for you.' },
      { icon: CalendarX2, title: 'Freeze windows', text: 'Block deploys during a launch, an audit or a holiday. An optional production change window blocks deploys from Friday 16:00 to Sunday night (UTC).' },
      { icon: ShieldCheck, title: 'Emergency bypass with a reason', text: 'When a freeze must be broken, the person deploying writes why. The reason is kept in the audit log.' },
      { icon: GitPullRequestArrow, title: 'Protected branches', text: 'Production targets only take the default branch, main, master or release/* branches. Rollbacks are always allowed.' },
    ],
  },
  {
    id: 'team',
    eyebrow: 'Team & security',
    title: 'Everyone sees what they need, nothing more.',
    lead: 'Secrets are encrypted at rest, and roles decide who can deploy and who can only look.',
    features: [
      { icon: UserCog, title: 'Roles', text: 'Admins manage servers, projects and people. Deployers deploy. Viewers can follow deploys and logs without changing anything.' },
      { icon: KeyRound, title: 'Encrypted secrets', text: 'SSH keys, passwords and environment values are encrypted with AES-256-GCM. Keys and passwords are never shown again after saving.' },
      { icon: ShieldCheck, title: 'Two-factor sign-in', text: 'Authenticator-app codes with recovery codes. Admins can require two-factor sign-in for the whole workspace.' },
      { icon: ScrollText, title: 'Audit log', text: 'Who deployed what, who changed a setting, who invited whom. Entries are kept for good.' },
      { icon: Timer, title: 'Sign-out after inactivity', text: 'Admins choose how long a session can sit idle before people have to sign in again.' },
    ],
  },
  {
    id: 'integrations',
    eyebrow: 'Integrations & automation',
    title: 'Fits the tools you already use.',
    lead: 'Start deploys from a push, from CI or by hand, and hear about them where your team talks.',
    features: [
      { icon: Webhook, title: 'Push-to-deploy', text: 'Connect GitHub and pick a repository. A push to a target’s branch starts a deploy. GitLab push webhooks work too.' },
      { icon: GitPullRequestArrow, title: 'API tokens for CI', text: 'Read-only or deploy tokens, shown once and stored only as a hash. Use them from GitHub Actions or any CI.' },
      { icon: BellRing, title: 'Chat alerts', text: 'Deploy started, succeeded and failed messages in Slack, Microsoft Teams or Discord.' },
      { icon: Database, title: 'Database and Artisan tools', text: 'Import a MySQL .sql dump into a target’s database, or run an Artisan command on a Laravel target, from the console.' },
    ],
  },
  {
    id: 'insight',
    eyebrow: 'Insight',
    title: 'Know how delivery is going.',
    lead: 'Numbers from your own deploys, and help reading a failed one.',
    features: [
      { icon: ListChecks, title: 'Delivery metrics', text: 'Deploy frequency, change failure rate, time from start to live, and time to recover, per project, over the last 7, 30 or 90 days.' },
      { icon: Bot, title: 'AI failure diagnosis', text: 'Ask for a plain-language reading of a failed deploy’s log and a likely fix. Included on the trial, Pro and Enterprise plans.' },
      { icon: FileText, title: 'Client release notes', text: 'Turn the commits in a deploy into release notes you can send to a client. Also an AI feature.' },
    ],
  },
]

export function FeaturesView() {
  return (
    <SiteLayout title="Features">
      <PageHero
        eyebrow="Product"
        title="Everything around the deploy, on servers you own."
        lead="PortalOps deploys from Git over SSH, keeps your secrets encrypted, and gives your team rules, rollbacks and a record of what happened."
      >
        <nav aria-label="Feature areas" className="flex flex-wrap gap-2">
          {AREAS.map((a) => (
            <a
              key={a.id}
              href={`#${a.id}`}
              className="px-3 py-1.5 rounded-lg border border-white/[0.08] bg-white/[0.02] text-[14px] text-zinc-300 hover:text-white hover:border-white/20 transition-colors"
            >
              {a.eyebrow}
            </a>
          ))}
        </nav>
      </PageHero>

      {AREAS.map((area, i) => (
        <Section key={area.id} id={area.id} border={i > 0}>
          <Container>
            <SectionHeading eyebrow={area.eyebrow} title={area.title} lead={area.lead} />
            <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-12">
              {area.features.map((f) => (
                <Feature key={f.title} icon={f.icon} title={f.title}>
                  {f.text}
                </Feature>
              ))}
            </div>

            {area.id === 'integrations' && (
              <div className="mt-16 grid lg:grid-cols-[1fr_1.2fr] gap-10 items-center">
                <div>
                  <h3 className="text-[20px] font-semibold text-white">Deploy from CI in one request</h3>
                  <p className="mt-3 text-[15px] leading-relaxed text-zinc-400">
                    Create a token with the deploy scope in Settings, store it as a CI secret, and call the deploy endpoint. Leave out the
                    targets to deploy all of the project’s targets, or name them.
                  </p>
                  <ButtonLink to="/docs#api" tone="secondary" arrow className="mt-6">
                    API docs
                  </ButtonLink>
                </div>
                <CodeWindow title=".github/workflows/deploy.yml" meta="step">
                  <pre className="text-zinc-300 whitespace-pre">
{`- name: Deploy with PortalOps
  run: |
    curl -fsS -X POST \\
      "https://portalops.online/api/v1/projects/$PROJECT_ID/deploy" \\
      -H "Authorization: Bearer $PORTALOPS_TOKEN" \\
      -H "Content-Type: application/json" \\
      -d '{"branch": "main"}'`}
                  </pre>
                </CodeWindow>
              </div>
            )}
          </Container>
        </Section>
      ))}

      <CtaBand title="See it on one of your own servers." />
    </SiteLayout>
  )
}
