import {
  Activity,
  BellRing,
  Bot,
  Boxes,
  CalendarX2,
  ChevronDown,
  GitPullRequestArrow,
  KeyRound,
  Lock,
  RotateCcw,
  ScrollText,
  Server,
  Terminal,
  Users,
} from 'lucide-react'
import { SiteLayout } from '../components/site/SiteLayout'
import { ProductPreview } from '../components/site/ProductPreview'
import { PricingTable } from '../components/site/Pricing'
import { ButtonLink, Card, CheckList, Container, CtaBand, Feature, Glow, Section, SectionHeading } from '../components/site/ui'

const SERVERS = ['Ubuntu & Debian VPS', 'Hetzner', 'DigitalOcean', 'AWS EC2', 'cPanel & Hostinger (SSH)', 'Windows Server (OpenSSH)']
const STACKS = ['Laravel & PHP', 'Node.js', 'Vite, React & Vue SPAs', 'Static sites']

const STEPS = [
  {
    n: '01',
    title: 'Connect a server',
    text: 'Add any machine you can reach over SSH, with a key or a password. Credentials are encrypted before they are stored, and the server’s host key is pinned on first connect.',
  },
  {
    n: '02',
    title: 'Add a project',
    text: 'Pick a GitHub repository, then add targets such as Staging and Production: the server, folder and branch for each, its environment variables, and commands to run before and after.',
  },
  {
    n: '03',
    title: 'Push to deploy',
    text: 'A push to the branch starts a deploy, or click Deploy. Watch the log live, and roll back to any earlier successful commit if something is wrong.',
  },
]

const FEATURES = [
  { icon: Terminal, title: 'Live deploy logs', text: 'Every line from your server streams into the console as it happens, and stays searchable afterwards.' },
  { icon: RotateCcw, title: 'One-click rollback', text: 'Redeploy any earlier successful commit. Optionally roll back automatically when a deploy fails.' },
  { icon: Boxes, title: 'Knows your stack', text: 'Detects Laravel, Node.js and single-page apps and handles Composer, permissions and routing. Your own commands run before and after, for builds and migrations.' },
  { icon: KeyRound, title: 'Encrypted environment', text: 'Environment variables are stored with AES-256-GCM, readable only by your workspace admins, and written to the server’s .env at deploy time, never into logs.' },
  { icon: CalendarX2, title: 'Deploy guardrails', text: 'Freeze windows, a weekend change window for production, and protected branches. Emergency deploys need a written reason.' },
  { icon: Users, title: 'Team roles', text: 'Admins, deployers and viewers. Two-factor sign-in, which you can make required, and an audit log of every change.' },
  { icon: BellRing, title: 'Alerts where you work', text: 'Deploy started, succeeded and failed messages in Slack, Microsoft Teams or Discord.' },
  { icon: GitPullRequestArrow, title: 'CI and API tokens', text: 'Start deploys from GitHub Actions or any CI with a scoped API token, without sharing anyone’s login.' },
  { icon: Bot, title: 'AI failure diagnosis', text: 'When a deploy fails, get a plain-language reading of the log and a likely fix. Write client release notes from commits.' },
]

const AUDIENCES = [
  {
    icon: Activity,
    title: 'Product teams',
    text: 'Ship several apps to staging and production with the same steps every time, and see deploy frequency and failure rate at a glance.',
  },
  {
    icon: ScrollText,
    title: 'Agencies',
    text: 'Keep every client site on its own server and project, give clients read-only access, and send release notes written from your commits.',
  },
  {
    icon: Server,
    title: 'Hosting companies & internal platforms',
    text: 'Offer push-to-deploy on servers you already manage. Enterprise plans have no limits and are arranged with us directly.',
    cta: true,
  },
]

const FAQ = [
  {
    q: 'Does PortalOps host my application?',
    a: 'No. Your code runs on your own servers. PortalOps connects to them over SSH to deploy, so you keep your provider, your prices and your data.',
  },
  {
    q: 'Which servers work?',
    a: 'Any Linux server you can reach over SSH (Ubuntu, Debian and similar), shared hosting that gives you SSH access such as cPanel or Hostinger, and Windows Server with OpenSSH and Git for Windows. The server needs Git and the runtime your app uses (PHP, Composer or Node.js).',
  },
  {
    q: 'Are deploys zero-downtime?',
    a: 'Not yet. PortalOps fetches the new commit into your target folder and builds it there, so there is a short window while files and dependencies update. For most PHP and static sites it is a few seconds. Atomic release switching is on our roadmap.',
  },
  {
    q: 'How are my SSH keys and secrets protected?',
    a: 'They are encrypted with AES-256-GCM before they are stored. SSH keys and passwords are never shown again after you save them, and environment values are visible only to your workspace admins, never to our support staff. See the Security page for details.',
  },
  {
    q: 'What happens when a deploy fails?',
    a: 'The deploy stops and is marked failed, the full log is kept, and your team is alerted. You can ask for an AI diagnosis, retry, or roll back. You can also turn on automatic rollback to the last good commit.',
  },
  {
    q: 'Can I deploy from CI?',
    a: 'Yes. Create an API token in Settings and call the deploy endpoint from GitHub Actions or any CI. The Docs have a ready-made example.',
  },
]

export function LandingPage() {
  return (
    <SiteLayout title="Push-to-deploy for your own servers">
      {/* Hero */}
      <div className="relative overflow-hidden">
        <Glow />
        <Container className="relative pt-14 sm:pt-20 pb-20 sm:pb-24 grid lg:grid-cols-[1.05fr_1fr] gap-14 lg:gap-12 items-center">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-white/10 bg-white/[0.03] text-[13px] text-zinc-300">
              <span className="w-1.5 h-1.5 rounded-full bg-[#00DF8F]" aria-hidden="true" />
              Push-to-deploy for your own servers
            </div>
            <h1 className="mt-6 text-[40px] sm:text-[56px] lg:text-[60px] leading-[1.02] font-semibold tracking-[-0.03em] text-white text-balance">
              Deploy from Git to the servers you <span className="text-[#00DF8F]">already run.</span>
            </h1>
            <p className="mt-6 max-w-[540px] text-[17px] sm:text-[18px] leading-relaxed text-zinc-400 text-pretty">
              Connect a Linux VPS, shared hosting with SSH, or Windows Server. PortalOps fetches the exact commit, writes your
              environment, runs your build and migration commands, and streams every line of the log, with rollback one click away.
            </p>
            <div className="mt-9 flex flex-col sm:flex-row gap-3">
              <ButtonLink to="/register" size="lg" arrow>
                Start free trial
              </ButtonLink>
              <ButtonLink href="#how-it-works" size="lg" tone="secondary">
                See how it works
              </ButtonLink>
            </div>
            <p className="mt-5 text-[13.5px] text-zinc-500">14-day trial · No card needed · No charge for compute</p>
          </div>
          <ProductPreview />
        </Container>
      </div>

      {/* Works with */}
      <div className="border-y border-white/[0.07] bg-[#04080A]">
        <Container className="py-10 grid md:grid-cols-[auto_1fr] gap-x-10 gap-y-6 items-start">
          <div className="text-[13px] text-zinc-500 md:pt-1.5 md:w-[150px]">Servers</div>
          <ul className="flex flex-wrap gap-2">
            {SERVERS.map((s) => (
              <li key={s} className="px-3 py-1.5 rounded-lg border border-white/[0.08] bg-white/[0.02] text-[14px] text-zinc-300">{s}</li>
            ))}
          </ul>
          <div className="text-[13px] text-zinc-500 md:pt-1.5">Stacks detected</div>
          <ul className="flex flex-wrap gap-2">
            {STACKS.map((s) => (
              <li key={s} className="px-3 py-1.5 rounded-lg border border-white/[0.08] bg-white/[0.02] text-[14px] text-zinc-300">{s}</li>
            ))}
          </ul>
        </Container>
      </div>

      {/* How it works */}
      <Section id="how-it-works">
        <Container>
          <SectionHeading
            eyebrow="How it works"
            title="From repository to running app in three steps."
            lead="No agent to install and no new hosting account. If you can SSH into it, you can deploy to it."
          />
          <ol className="mt-14 grid md:grid-cols-3 gap-5">
            {STEPS.map((s) => (
              <Card as="li" key={s.n} className="p-7">
                <div className="font-mono text-[13px] text-[#00DF8F]">{s.n}</div>
                <h3 className="mt-4 text-[18px] font-semibold text-white">{s.title}</h3>
                <p className="mt-2.5 text-[14.5px] leading-relaxed text-zinc-400">{s.text}</p>
              </Card>
            ))}
          </ol>
        </Container>
      </Section>

      {/* Features */}
      <Section id="features" border>
        <Container>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <SectionHeading eyebrow="What you get" title="Everything around the deploy, not just the deploy." />
            <ButtonLink to="/features" tone="secondary" arrow className="self-start md:self-auto">
              All features
            </ButtonLink>
          </div>
          <div className="mt-14 grid sm:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-12">
            {FEATURES.map((f) => (
              <Feature key={f.title} icon={f.icon} title={f.title}>
                {f.text}
              </Feature>
            ))}
          </div>
        </Container>
      </Section>

      {/* Security strip */}
      <Section border className="bg-[#04080A]">
        <Container className="grid lg:grid-cols-2 gap-12 items-center">
          <div>
            <SectionHeading
              eyebrow="Security"
              title="Your keys stay secret, even from us."
              lead="SSH keys and passwords are encrypted at rest and never shown again once saved; environment values only to your workspace admins. Our own support staff can only view a workspace read-only, for a limited time, and your admins are emailed when they do."
            />
            <ButtonLink to="/security" tone="secondary" arrow className="mt-8">
              How we protect your servers
            </ButtonLink>
          </div>
          <Card className="p-7">
            <div className="flex items-center gap-3">
              <Lock className="w-5 h-5 text-[#00DF8F]" aria-hidden="true" />
              <span className="text-[15px] font-semibold text-white">In every workspace</span>
            </div>
            <CheckList
              className="mt-5"
              items={[
                'AES-256-GCM encryption for keys, passwords and env values',
                'SSH host keys pinned, so a changed server is refused',
                'Two-factor sign-in, and a setting to require it for everyone',
                'Roles: admin, deployer and viewer',
                'Audit log of every change, kept for good',
                'Sign-out after inactivity, set by your admins',
              ]}
            />
          </Card>
        </Container>
      </Section>

      {/* Who it's for */}
      <Section border>
        <Container>
          <SectionHeading eyebrow="Who it's for" title="Teams who want their own servers without the busywork." />
          <div className="mt-14 grid md:grid-cols-3 gap-5">
            {AUDIENCES.map((a) => (
              <Card key={a.title} className="p-7 flex flex-col">
                <a.icon className="w-5 h-5 text-[#00DF8F]" aria-hidden="true" />
                <h3 className="mt-5 text-[17px] font-semibold text-white">{a.title}</h3>
                <p className="mt-2.5 text-[14.5px] leading-relaxed text-zinc-400 flex-1">{a.text}</p>
                {a.cta && (
                  <ButtonLink to="/contact?category=hosting-provider&subject=Partnership" tone="secondary" arrow className="mt-6 self-start">
                    Talk to us
                  </ButtonLink>
                )}
              </Card>
            ))}
          </div>
        </Container>
      </Section>

      {/* Pricing */}
      <Section id="pricing" border>
        <Container>
          <SectionHeading center eyebrow="Pricing" title="Pay for the workspace, not the servers." lead="Your servers are billed by your provider as they are today. PortalOps charges per workspace." />
          <div className="mt-14">
            <PricingTable />
          </div>
        </Container>
      </Section>

      {/* FAQ */}
      <Section id="faq" border>
        <Container narrow>
          <SectionHeading center eyebrow="FAQ" title="Questions people ask first." />
          <div className="mt-12 divide-y divide-white/[0.07] border-y border-white/[0.07]">
            {FAQ.map((f) => (
              <details key={f.q} className="group py-5">
                <summary className="flex items-center justify-between gap-6 cursor-pointer list-none text-[16px] font-medium text-white [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <ChevronDown className="w-4 h-4 text-zinc-500 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
                </summary>
                <p className="mt-3 pr-10 text-[15px] leading-relaxed text-zinc-400">{f.a}</p>
              </details>
            ))}
          </div>
        </Container>
      </Section>

      <CtaBand />
    </SiteLayout>
  )
}

export default LandingPage
