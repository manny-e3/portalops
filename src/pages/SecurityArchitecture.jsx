import {
  Eye,
  FileClock,
  Fingerprint,
  KeyRound,
  Lock,
  ScrollText,
  ServerCog,
  ShieldCheck,
  Timer,
  UserCog,
  Webhook,
} from 'lucide-react'
import { SiteLayout } from '../components/site/SiteLayout'
import { ButtonLink, Card, CheckList, Code, Container, CtaBand, Feature, PageHero, Section, SectionHeading } from '../components/site/ui'

const SECRETS = [
  {
    icon: Lock,
    title: 'Encrypted at rest',
    text: (
      <>
        SSH private keys, server passwords and environment values are encrypted with AES-256-GCM before they reach the database, each with its own random IV. The
        stored form is <Code>v1:iv:tag:ciphertext</Code>, so the key can be rotated later.
      </>
    ),
  },
  {
    icon: Eye,
    title: 'Never shown again',
    text: 'Once saved, SSH keys and passwords are never sent back to the browser. Environment values can be read only by your workspace admins, in the environment editor, and are never written into deploy logs or the audit log.',
  },
  {
    icon: Fingerprint,
    title: 'Host keys pinned',
    text: 'The first connection to a server records its SSH host key fingerprint (SHA-256). If the server later presents a different key, the connection is refused, so a swapped or intercepted server is not deployed to.',
  },
  {
    icon: KeyRound,
    title: 'API tokens hashed',
    text: (
      <>
        API tokens start with <Code>dp_live_</Code>, are shown once when created, and only their SHA-256 hash is stored. Each has a scope (read or deploy), an optional
        expiry, and can be revoked at any time.
      </>
    ),
  },
]

const ACCOUNTS = [
  'Passwords hashed with argon2id',
  'Two-factor sign-in with an authenticator app, plus 10 single-use recovery codes stored as hashes',
  'Admins can require two-factor sign-in for everyone in the workspace',
  'Short-lived access tokens (15 minutes by default) in httpOnly cookies',
  'Refresh tokens rotate on every use; reusing an old one ends every session for that account',
  'A CSRF token header on every write request',
  'Rate limits on sign-in, sign-up, password reset, two-factor codes and the whole API',
  'Optional sign-out after inactivity, set by workspace admins',
]

const ROLES = [
  ['Admin', 'Manages projects, servers, environment values, members, API tokens, notifications, billing and workspace settings. Reads the audit log.'],
  ['Deployer', 'Starts, cancels and rolls back deploys. Cannot see environment values or change servers.'],
  ['Viewer', 'Sees projects, servers, deploys and their logs. Cannot change anything.'],
]

const STAFF = [
  'Our staff never see your SSH keys, server passwords, environment values, webhook URLs, API token values or invitation links.',
  'To help with a problem, support staff can open a read-only view of a workspace for 15 minutes to 2 hours. They see what a Viewer sees and can change nothing.',
  'Each view needs a written reason, and your workspace admins are emailed when it starts. It appears in your audit log.',
  'Staff need two-factor sign-in, and every action they take is recorded with the reason they gave.',
]

export function SecurityArchitecture() {
  return (
    <SiteLayout title="Security">
      <PageHero
        eyebrow="Security"
        title="Built to hold the keys to your servers."
        lead="PortalOps connects to your servers over SSH, so it stores the credentials to do that. Here is exactly how they, your accounts and your data are protected."
      />

      <Section>
        <Container>
          <SectionHeading eyebrow="Secrets" title="Server credentials and environment values" />
          <div className="mt-12 grid sm:grid-cols-2 gap-x-12 gap-y-12">
            {SECRETS.map((s) => (
              <Feature key={s.title} icon={s.icon} title={s.title}>
                {s.text}
              </Feature>
            ))}
          </div>
        </Container>
      </Section>

      <Section border className="bg-[#04080A]">
        <Container className="grid lg:grid-cols-2 gap-12 items-start">
          <SectionHeading
            eyebrow="Accounts and sessions"
            title="Signing in is protected end to end."
            lead="The same rules apply to every account, including ours."
          />
          <Card className="p-7">
            <CheckList items={ACCOUNTS} />
          </Card>
        </Container>
      </Section>

      <Section border>
        <Container>
          <SectionHeading
            eyebrow="Access inside your workspace"
            title="Three roles, enforced by the API."
            lead="Buttons are hidden in the console for convenience, but every request is checked on the server against the same rules."
          />
          <div className="mt-12 grid md:grid-cols-3 gap-5">
            {ROLES.map(([role, text]) => (
              <Card key={role} className="p-7">
                <div className="flex items-center gap-2.5">
                  <UserCog className="w-4 h-4 text-[#00DF8F]" aria-hidden="true" />
                  <h3 className="text-[16px] font-semibold text-white">{role}</h3>
                </div>
                <p className="mt-3 text-[14.5px] leading-relaxed text-zinc-400">{text}</p>
              </Card>
            ))}
          </div>
        </Container>
      </Section>

      <Section border className="bg-[#04080A]">
        <Container className="grid lg:grid-cols-2 gap-12 items-start">
          <SectionHeading
            eyebrow="Our staff"
            title="What PortalOps employees can and can't see."
            lead="Running the service means our team can see that your workspace exists, its plan and its usage. It does not mean access to your servers."
          />
          <Card className="p-7">
            <CheckList items={STAFF} />
          </Card>
        </Container>
      </Section>

      <Section border>
        <Container>
          <SectionHeading eyebrow="Records and integrations" title="Everything is written down." />
          <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-3 gap-x-12 gap-y-12">
            <Feature icon={ScrollText} title="Audit log">
              Sign-ins, deploys, rollbacks, changes to servers, projects, members, tokens and settings are recorded with who did it, from where and when. The audit log is
              kept for as long as your workspace exists.
            </Feature>
            <Feature icon={Webhook} title="Signed webhooks">
              GitHub deliveries must carry a valid <Code>X-Hub-Signature-256</Code> HMAC of the exact body, and GitLab deliveries the project's secret token. Anything else is
              refused and logged, and repeated deliveries are ignored.
            </Feature>
            <Feature icon={ShieldCheck} title="Deploy guardrails">
              Freeze windows, a weekend change window for production, and protected branches stop risky deploys. Overriding one needs an allowed role and a written reason, which
              goes in the audit log.
            </Feature>
            <Feature icon={FileClock} title="Log retention">
              Deploy log lines are deleted after the server's retention period (90 days by default), or sooner if your admins choose. Deploy records themselves are kept.
            </Feature>
            <Feature icon={Timer} title="Time limits">
              Each deploy has a time limit (30 minutes by default, lower if your admins choose), so a stuck command can't hold a server lock forever.
            </Feature>
            <Feature icon={ServerCog} title="Your servers, your data">
              Your code and databases stay on your servers. PortalOps keeps what it needs to deploy: project settings, encrypted credentials, deploy history and logs.
            </Feature>
          </div>
        </Container>
      </Section>

      <Section border className="bg-[#04080A]">
        <Container narrow>
          <Card className="p-8 sm:p-10">
            <h2 className="text-[24px] font-semibold tracking-tight text-white">Report a vulnerability</h2>
            <p className="mt-3 text-[15px] leading-relaxed text-zinc-400">
              If you think you've found a security problem, email <a href="mailto:info@portalops.online?subject=Security%20report" className="text-[#00DF8F] hover:underline">info@portalops.online</a>{' '}
              with “Security report” in the subject, or use the contact form's security topic. Tell us what you found and how to reproduce it. Please don't access other
              people's data or disrupt the service, and give us a reasonable time to fix the issue before sharing it.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <ButtonLink to="/contact?category=security&subject=Security%20report" arrow>Report an issue</ButtonLink>
              <ButtonLink to="/privacy" tone="secondary">Privacy policy</ButtonLink>
            </div>
          </Card>
        </Container>
      </Section>

      <CtaBand title="Keep your servers. Lose the deploy scripts." />
    </SiteLayout>
  )
}
