import { useEffect, useState } from 'react'
import { Info } from 'lucide-react'
import { SiteLayout } from '../components/site/SiteLayout'
import { ButtonLink, Card, CheckList, Code, CodeWindow, Container, CtaBand, PageHero } from '../components/site/ui'

// Everything here describes what the API and the deploy engine do today
// (api/utils/buildScript.js, api/jobs/deploy.job.js, api/services/*). Keep it in step.

const TOC = [
  ['quickstart', 'Quickstart'],
  ['requirements', 'Server requirements'],
  ['servers', 'Connecting a server'],
  ['projects', 'Projects and targets'],
  ['environment', 'Environment variables'],
  ['deploys', 'What a deploy does'],
  ['rollbacks', 'Rollbacks'],
  ['guardrails', 'Guardrails'],
  ['webhooks', 'GitHub & GitLab webhooks'],
  ['api', 'API tokens & CI'],
  ['notifications', 'Chat notifications'],
  ['roles', 'Roles'],
  ['settings', 'Workspace settings'],
]

function H2({ id, children }) {
  return (
    <h2 id={id} className="scroll-mt-24 text-[26px] font-semibold tracking-[-0.015em] text-white">
      <a href={`#${id}`} className="hover:underline decoration-white/20 underline-offset-4">
        {children}
      </a>
    </h2>
  )
}

function H3({ children }) {
  return <h3 className="mt-8 text-[17px] font-semibold text-white">{children}</h3>
}

function P({ children }) {
  return <p className="mt-4 text-[15.5px] leading-[1.75] text-zinc-400">{children}</p>
}

function Note({ children }) {
  return (
    <div className="mt-5 flex gap-3 rounded-xl border border-sky-400/20 bg-sky-400/[0.05] p-4 text-[14.5px] leading-relaxed text-zinc-300">
      <Info className="w-4 h-4 mt-[3px] shrink-0 text-sky-300" aria-hidden="true" />
      <div>
        <span className="sr-only">Note: </span>
        {children}
      </div>
    </div>
  )
}

function Steps({ items }) {
  return (
    <ol className="mt-6 space-y-4">
      {items.map((item, i) => (
        <li key={i} className="flex gap-4">
          <span className="w-7 h-7 shrink-0 rounded-full border border-white/10 bg-white/[0.04] font-mono text-[12.5px] text-[#00DF8F] flex items-center justify-center" aria-hidden="true">
            {i + 1}
          </span>
          <div className="pt-0.5 text-[15.5px] leading-[1.7] text-zinc-400">{item}</div>
        </li>
      ))}
    </ol>
  )
}

function Table({ head, rows }) {
  return (
    <div className="mt-6 overflow-x-auto rounded-xl border border-white/[0.08]">
      <table className="w-full text-left text-[14px]">
        <thead className="bg-white/[0.03] text-zinc-300">
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className="px-4 py-3 font-medium">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-white/[0.06] text-zinc-400">
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j} className="px-4 py-3 align-top leading-relaxed">{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Block({ children }) {
  return <pre className="whitespace-pre text-zinc-300">{children}</pre>
}

/** Highlights the section being read in the table of contents. */
function useActiveSection() {
  const [active, setActive] = useState(TOC[0][0])
  useEffect(() => {
    const els = TOC.map(([id]) => document.getElementById(id)).filter(Boolean)
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]) setActive(visible[0].target.id)
      },
      { rootMargin: '-80px 0px -70% 0px' },
    )
    els.forEach((el) => obs.observe(el))
    return () => obs.disconnect()
  }, [])
  return active
}

const CURL = `curl -X POST "https://portalops.online/api/v1/projects/$PROJECT_ID/deploy" \\
  -H "Authorization: Bearer $PORTALOPS_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{ "branch": "main", "targetIds": ["$TARGET_ID"] }'`

const RESPONSE = `HTTP/1.1 202 Accepted
{
  "started": [ { "id": "…", "number": 128, "targetId": "…", "status": "QUEUED" } ],
  "skipped": []
}`

const ACTIONS = `# .github/workflows/deploy.yml
name: Deploy
on:
  push:
    branches: [main]
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - name: Deploy with PortalOps
        run: |
          curl --fail -X POST \\
            "https://portalops.online/api/v1/projects/\${{ vars.PORTALOPS_PROJECT_ID }}/deploy" \\
            -H "Authorization: Bearer \${{ secrets.PORTALOPS_TOKEN }}" \\
            -H "Content-Type: application/json" \\
            -d '{ "branch": "main" }'`

export function DocsView() {
  const active = useActiveSection()

  return (
    <SiteLayout title="Documentation">
      <PageHero
        eyebrow="Documentation"
        title="Deploy your first app in about ten minutes."
        lead="Connect a server, point a project at your repository, and deploy. These docs describe exactly what PortalOps does on your server, so nothing is a surprise."
      >
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="#quickstart" arrow>Start the quickstart</ButtonLink>
          <ButtonLink href="#api" tone="secondary">API tokens & CI</ButtonLink>
        </div>
      </PageHero>

      <Container className="py-14 sm:py-16 grid lg:grid-cols-[220px_1fr] gap-12">
        {/* Table of contents */}
        <nav aria-label="On this page" className="hidden lg:block">
          <div className="sticky top-24">
            <div className="text-[12px] font-mono uppercase tracking-[0.14em] text-zinc-500">On this page</div>
            <ul className="mt-4 space-y-0.5 border-l border-white/[0.08]">
              {TOC.map(([id, label]) => (
                <li key={id}>
                  <a
                    href={`#${id}`}
                    aria-current={active === id ? 'location' : undefined}
                    className={`-ml-px block border-l py-1.5 pl-4 text-[14px] transition-colors ${active === id ? 'border-[#00DF8F] text-white' : 'border-transparent text-zinc-500 hover:text-zinc-200'}`}
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </nav>

        <article className="min-w-0 max-w-[760px] space-y-20">
          {/* Mobile table of contents */}
          <details className="lg:hidden rounded-xl border border-white/[0.08] bg-[#0A1215] px-5 py-4">
            <summary className="cursor-pointer text-[15px] font-medium text-white">On this page</summary>
            <ul className="mt-3 space-y-2">
              {TOC.map(([id, label]) => (
                <li key={id}>
                  <a href={`#${id}`} className="text-[14.5px] text-zinc-400 hover:text-white">{label}</a>
                </li>
              ))}
            </ul>
          </details>

          <section>
            <H2 id="quickstart">Quickstart</H2>
            <Steps
              items={[
                <>
                  <a href="/register" className="text-[#00DF8F] hover:underline">Create an account</a>. You get a workspace with a 14-day trial; no card is needed.
                </>,
                <>
                  In <strong className="text-zinc-200">Servers</strong>, add a server: its address, SSH port and user. Let PortalOps generate an SSH key and add the public key it
                  shows to <Code>~/.ssh/authorized_keys</Code> on the server, or use the server's password. Click <strong className="text-zinc-200">Test</strong> to check the
                  connection.
                </>,
                <>
                  In <strong className="text-zinc-200">Projects</strong>, create a project from your repository URL (or pick one after connecting GitHub) and its default branch.
                </>,
                <>
                  Add a <strong className="text-zinc-200">target</strong> for each place the app runs, such as Staging and Production: the server, the absolute folder to deploy
                  into, an optional branch, and commands to run before and after.
                </>,
                <>Add environment variables for each target. They are written to <Code>.env</Code> in the target folder on every deploy.</>,
                <>
                  Click <strong className="text-zinc-200">Deploy</strong> and watch the log. To deploy on every push, turn on auto-deploy and add the{' '}
                  <a href="#webhooks" className="text-[#00DF8F] hover:underline">webhook</a>.
                </>,
              ]}
            />
          </section>

          <section>
            <H2 id="requirements">Server requirements</H2>
            <P>PortalOps installs nothing permanent on your server. It connects over SSH, runs a bash script and disconnects. The server needs:</P>
            <Table
              head={['Server', 'What it needs']}
              rows={[
                ['Linux VPS (Ubuntu, Debian and similar)', <>SSH access, <Code>bash</Code> and <Code>git</Code>, plus your app's runtime.</>],
                ['Shared hosting (cPanel, Hostinger and similar)', 'SSH access enabled in your hosting panel, and git. PortalOps looks for the PHP and Node.js versions these hosts install.'],
                ['Windows Server', <>The OpenSSH server and Git for Windows, whose bash runs the deploy script. PHP from WAMP, XAMPP or Laragon is found automatically.</>],
              ]}
            />
            <P>
              For the app itself: PHP and Composer for Laravel and other PHP apps, Node.js and npm for Node.js apps and front-ends that need a build. The server fetches the
              repository itself, so it must be able to reach your Git host.
            </P>
            <Note>
              For a private repository, tick <strong>This repository is private</strong> when you create the project (or open the project's Settings tab).
              PortalOps generates a deploy key, or takes your own private key without a passphrase. Add the public key to the repository as a read-only
              deploy key, then use <strong>Test access</strong> to check it from one of your servers. During a deploy the key is written to a file only the
              SSH user can read, used for the fetch, and deleted. An HTTPS URL with an access token also works.
            </Note>
          </section>

          <section>
            <H2 id="servers">Connecting a server</H2>
            <CheckList
              className="mt-6"
              items={[
                <span key="k">With key authentication and no key pasted, PortalOps generates a key pair and shows the public key once. The private key is encrypted and never shown.</span>,
                <span key="p">Passwords and pasted private keys (with optional passphrase) are encrypted with AES-256-GCM before they are stored.</span>,
                <span key="f">
                  The first successful connection pins the server's host key fingerprint. If it changes later, connections are refused until an admin resets the fingerprint on
                  the server's page, which is audited.
                </span>,
                <span key="u">The default SSH user is <Code>portalops</Code> on port 22; change both to match your server.</span>,
              ]}
            />
          </section>

          <section>
            <H2 id="projects">Projects and targets</H2>
            <P>
              A <strong className="text-zinc-200">project</strong> is one repository. A <strong className="text-zinc-200">target</strong> is one place it runs: a server, an absolute
              folder such as <Code>/var/www/shop</Code> (on Windows, <Code>/c/inetpub/shop</Code>), and the branch to deploy (the project's default branch if left empty).
            </P>
            <Table
              head={['Target field', 'Used for']}
              rows={[
                ['Name', <>Also decides the environment: names containing <em>staging</em>, <em>qa</em>/<em>test</em>, <em>preview</em> or <em>dev</em> are treated as those; any other name counts as <strong className="text-zinc-200">production</strong>, which guardrails protect.</>],
                ['Pre-deploy commands', 'Run after the code is fetched and .env is written, before PortalOps builds the app.'],
                ['Post-deploy commands', <>Run after the build, e.g. <Code>php artisan migrate --force</Code> or restarting a process manager.</>],
              ]}
            />
          </section>

          <section>
            <H2 id="environment">Environment variables</H2>
            <P>
              Each target has its own variables, up to 200. On every deploy they are written to <Code>.env</Code> in the target folder with owner-only permissions. Values are sent
              encoded inside the script, so they never appear in the deploy log, and the audit log records which keys changed, never their values.
            </P>
            <Note>Only workspace admins can read or change environment values. Deployers and viewers see neither the values nor the editor.</Note>
          </section>

          <section>
            <H2 id="deploys">What a deploy does</H2>
            <P>A deploy runs on the worker, one at a time per target. If a target already has a deploy queued or running, a new request for it is skipped, not queued twice.</P>
            <Steps
              items={[
                'Connects over SSH and checks the pinned host key.',
                <>In the target folder, fetches the branch from your repository and checks out the exact commit (<Code>git fetch</Code>, then <Code>git reset --hard</Code>). The deploy updates this folder in place.</>,
                <>Writes <Code>.env</Code> from the target's variables, then runs your pre-deploy commands.</>,
                'Detects the app and prepares it: Laravel and PHP apps get Composer dependencies, storage permissions and links, and web-server routing; front-ends get their build and SPA routing; Node.js apps get their dependencies.',
                'Runs your post-deploy commands.',
                'Records the commit, streams every line of output into the log, and marks the deploy succeeded or failed.',
              ]}
            />
            <Note>
              Deploys stop at the time limit (30 minutes by default) and can be cancelled from the console. Because files are updated in place, there is a short window
              during each deploy while files and dependencies change; atomic release switching isn't available yet.
            </Note>
          </section>

          <section>
            <H2 id="rollbacks">Rollbacks</H2>
            <P>
              Rolling back starts a new deploy of an earlier successful commit on the same target, so it goes through the same steps and appears in the history with the trigger{' '}
              <Code>ROLLBACK</Code>. Admins and deployers can roll back.
            </P>
            <P>
              With <strong className="text-zinc-200">Roll back automatically when a deploy fails</strong> on (Settings → Security), a failed deploy queues a rollback to the
              target's last successful commit. A failed rollback never triggers another one.
            </P>
          </section>

          <section>
            <H2 id="guardrails">Guardrails</H2>
            <Table
              head={['Guardrail', 'What it does']}
              rows={[
                ['Freeze windows', 'Block deploys to an environment between two times. Admins, and any roles the window allows, can override with a written emergency reason, which is audited.'],
                ['Weekend change window', 'When enabled in Policy Guardrails, blocks production deploys from Friday 16:00 to Sunday 23:59 UTC. Admins can override with a reason; webhook deploys cannot.'],
                ['Protected branches', 'Production targets only accept the project default branch, main, master or release/*. Rollbacks are allowed.'],
              ]}
            />
            <P>
              Overrides are sent as <Code>emergencyBypass</Code> with the deploy request.
            </P>
          </section>

          <section>
            <H2 id="webhooks">GitHub & GitLab webhooks</H2>
            <P>
              Turn on <strong className="text-zinc-200">auto-deploy</strong> for the project, then add a webhook in your repository settings. Each project has its own URL and
              secret. The secret is shown once, when the project is created; if you lose it, regenerate it on the project page and update the webhook.
            </P>
            <Table
              head={['Setting', 'GitHub', 'GitLab']}
              rows={[
                ['Payload URL', <Code key="g">/api/v1/webhooks/github/&lt;projectId&gt;</Code>, <Code key="l">/api/v1/webhooks/gitlab/&lt;projectId&gt;</Code>],
                ['Content type', <Code key="g">application/json</Code>, 'JSON (default)'],
                ['Secret', <>The project secret, checked as <Code>X-Hub-Signature-256</Code></>, <>The project secret, sent as <Code>X-Gitlab-Token</Code></>],
                ['Events', 'Just the push event', 'Push events'],
              ]}
            />
            <P>
              A push deploys every target whose branch matches the pushed branch, at the pushed commit. Pings, other events, deleted branches and branches no target deploys
              are acknowledged and ignored. Unsigned or wrongly signed deliveries get <Code>401</Code>, and repeated deliveries are ignored.
            </P>
          </section>

          <section>
            <H2 id="api">API tokens & CI</H2>
            <P>
              Admins create tokens in Settings → API Tokens. A token starts with <Code>dp_live_</Code> and is shown once. It acts as the person who created it, limited by its
              scope:
            </P>
            <Table
              head={['Scope', 'Allows']}
              rows={[
                [<Code key="r">deploy:read</Code>, 'Reading projects, servers, deploys and logs.'],
                [<Code key="w">deploy:write</Code>, 'The above, plus starting, cancelling and rolling back deploys, if the creator is an admin or deployer.'],
              ]}
            />
            <P>
              Tokens work only for <Code>/projects</Code>, <Code>/servers</Code>, <Code>/deployments</Code>, <Code>/telemetry</Code> and <Code>/governance</Code>. Requests
              with a token need no cookies or CSRF header.
            </P>
            <H3>Start a deploy</H3>
            <CodeWindow title="terminal" className="mt-4">
              <Block>{CURL}</Block>
            </CodeWindow>
            <P>
              The body is optional: <Code>branch</Code> overrides the targets' branches, <Code>targetIds</Code> limits the deploy to some targets (all targets otherwise), and{' '}
              <Code>emergencyBypass</Code> carries an override reason. The response is <Code>202</Code>:
            </P>
            <CodeWindow title="response" className="mt-4">
              <Block>{RESPONSE}</Block>
            </CodeWindow>
            <P>
              Follow a deploy with <Code>GET /api/v1/deployments/&lt;id&gt;</Code> and its log with <Code>GET /api/v1/deployments/&lt;id&gt;/logs</Code>. Starting deploys is
              limited to 30 requests a minute.
            </P>
            <H3>GitHub Actions</H3>
            <CodeWindow title=".github/workflows/deploy.yml" className="mt-4">
              <Block>{ACTIONS}</Block>
            </CodeWindow>
          </section>

          <section>
            <H2 id="notifications">Chat notifications</H2>
            <P>
              Admins can add a Slack, Microsoft Teams or Discord incoming webhook in Settings → Notifications. PortalOps posts when a deploy starts, succeeds or fails. Webhook
              URLs are stored encrypted and must be HTTPS addresses on that service's own webhook hosts. A failed delivery never affects the deploy.
            </P>
          </section>

          <section>
            <H2 id="roles">Roles</H2>
            <Table
              head={['Role', 'Can']}
              rows={[
                ['Admin', 'Everything: projects, servers, environment values, members, API tokens, notifications, guardrails, billing, workspace settings, audit log.'],
                ['Deployer', 'Start, cancel and roll back deploys; view everything a viewer can.'],
                ['Viewer', 'View projects, servers, deploys and logs.'],
              ]}
            />
          </section>

          <section>
            <H2 id="settings">Workspace settings</H2>
            <P>Admins set these in Settings → General and Settings → Security. Each change is recorded in the audit log.</P>
            <Table
              head={['Setting', 'Effect']}
              rows={[
                ['Deploys running at once', 'Lowers your plan’s limit for the workspace.'],
                ['Deploy time limit', 'Lowers the 30-minute default.'],
                ['Keep deploy logs', 'Deletes log lines sooner than the 90-day default. Deploy records stay.'],
                ['Protect production branches', 'See Guardrails.'],
                ['Roll back automatically', 'See Rollbacks.'],
                ['Require two-factor sign-in', 'Members without it can only reach their profile until they turn it on.'],
                ['Sign out after inactivity', 'Ends sessions idle for the chosen time (checked every 15 minutes).'],
              ]}
            />
          </section>

          <Card className="p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div>
              <div className="text-[16px] font-semibold text-white">Still stuck?</div>
              <p className="mt-1 text-[14.5px] text-zinc-400">Send us the deploy number and what you expected to happen.</p>
            </div>
            <ButtonLink to="/contact?category=support" tone="secondary" arrow>Contact support</ButtonLink>
          </Card>
        </article>
      </Container>

      <CtaBand />
    </SiteLayout>
  )
}
