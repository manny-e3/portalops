import { BellRing, GitBranch, GitPullRequestArrow, Server, Terminal, Webhook } from 'lucide-react'
import { SiteLayout } from '../components/site/SiteLayout'
import { ButtonLink, Card, CheckList, Code, Container, CtaBand, PageHero, Section, SectionHeading } from '../components/site/ui'

// What the deploy script (api/utils/buildScript.js) needs on a server and does for each stack.
const SERVERS = [
  {
    title: 'Linux VPS',
    examples: 'Ubuntu, Debian and similar, at Hetzner, DigitalOcean, AWS EC2, Vultr, Linode or your own hardware.',
    needs: ['SSH access with a key or password', 'Git', 'The runtime your app uses: PHP and Composer, or Node.js and npm', 'A user that can write to the target folder'],
  },
  {
    title: 'Shared hosting with SSH',
    examples: 'cPanel, Hostinger, CloudLinux and other hosts that give you an SSH login.',
    needs: [
      'SSH enabled on your hosting account',
      'Git available in the SSH shell',
      'PHP and Composer for PHP apps. Node.js is found in the usual cPanel, Hostinger and NVM locations',
      'Deploying into public_html or a subfolder of it is supported',
    ],
  },
  {
    title: 'Windows Server',
    examples: 'Windows with the OpenSSH server, including WAMP, XAMPP and Laragon setups.',
    needs: [
      'OpenSSH server, with Git for Windows (its Bash runs the deploy steps)',
      'PHP is found in WAMP, XAMPP, Laragon or Program Files',
      'Apache, if you want PortalOps to write routing rules',
      'Paths like C:\\xampp\\htdocs\\app are understood',
    ],
  },
]

const STACKS = [
  {
    title: 'Laravel and PHP',
    when: <>Detected when the folder has <Code>artisan</Code> or <Code>composer.json</Code> requires laravel/framework.</>,
    does: [
      <>Runs <Code>composer install --no-dev --optimize-autoloader</Code></>,
      'Creates the storage and bootstrap/cache folders and makes them writable',
      'Generates APP_KEY if your .env doesn’t have one',
      <>Runs <Code>php artisan storage:link</Code></>,
      'When the web root is the project folder (common on shared hosting), adds an index.php and .htaccess that send requests to public/ and block access to .env and other internal files',
    ],
  },
  {
    title: 'Single-page apps',
    when: 'Detected for front-end projects with an index.html and no PHP back end: Vite, React, Vue and similar.',
    does: [
      'Sets the <base href> for the domain root or the subfolder the app lives in',
      'Writes an .htaccess that sends every route to index.html',
      'After your post-deploy build, copies dist/ or build/ into the web root',
      'Sets file permissions Apache can serve',
    ],
  },
  {
    title: 'Node.js',
    when: 'PortalOps finds Node.js and npm on the server (preferring Node 22 or 20) and puts them on the path for your commands.',
    does: [
      <>Your post-deploy commands do the work, for example <Code>npm ci && npm run build</Code> and restarting your process manager</>,
      'On Windows: stops the old process on the app’s PORT, starts the new one in the background, and points Apache at it',
    ],
  },
  {
    title: 'Static sites',
    when: 'Plain HTML, CSS and JavaScript.',
    does: ['Fetched into the target folder as they are, with nothing extra to set up'],
  },
]

const CONNECT = [
  {
    icon: GitBranch,
    title: 'GitHub',
    text: 'Connect your GitHub account to pick repositories from a list. A push webhook starts a deploy when a target’s branch changes. Deliveries are checked with a signature.',
  },
  {
    icon: Webhook,
    title: 'GitLab',
    text: 'Add the project’s webhook URL and secret in GitLab, and pushes start deploys the same way.',
  },
  {
    icon: GitPullRequestArrow,
    title: 'CI with API tokens',
    text: 'GitHub Actions, GitLab CI, Jenkins or anything that can send an HTTP request. Tokens are read-only or deploy, and can expire.',
  },
  {
    icon: BellRing,
    title: 'Slack, Teams and Discord',
    text: 'Paste a channel’s incoming-webhook URL in Settings to get deploy started, succeeded and failed messages.',
  },
]

export function IntegrationsView() {
  return (
    <SiteLayout title="Servers & stacks">
      <PageHero
        eyebrow="Servers & stacks"
        title="If you can SSH into it, you can deploy to it."
        lead="PortalOps runs its deploy steps over SSH on your server. Here is what each kind of server needs, and what PortalOps sets up for each stack it recognises."
      />

      <Section id="servers">
        <Container>
          <SectionHeading eyebrow="Servers" title="What your server needs." />
          <div className="mt-12 grid md:grid-cols-3 gap-5">
            {SERVERS.map((s) => (
              <Card key={s.title} className="p-7">
                <Server className="w-5 h-5 text-[#00DF8F]" aria-hidden="true" />
                <h3 className="mt-5 text-[17px] font-semibold text-white">{s.title}</h3>
                <p className="mt-2 text-[14px] leading-relaxed text-zinc-500">{s.examples}</p>
                <CheckList className="mt-5" items={s.needs} />
              </Card>
            ))}
          </div>
          <Card className="mt-5 p-6 sm:p-7 flex gap-4">
            <GitBranch className="w-5 h-5 mt-0.5 text-[#00DF8F] shrink-0" aria-hidden="true" />
            <p className="text-[14.5px] leading-relaxed text-zinc-400">
              <span className="text-white font-medium">Private repositories.</span> The server fetches the code itself, so it needs read access to the
              repository. Mark the project as private and PortalOps makes a deploy key for it: add the public key to GitHub or GitLab, test access from
              a server, and deploys fetch with it. An HTTPS repository URL that includes an access token also works.
            </p>
          </Card>
        </Container>
      </Section>

      <Section id="stacks" border>
        <Container>
          <SectionHeading
            eyebrow="Stacks"
            title="What PortalOps does for each stack."
            lead="These steps run after the code is fetched and the .env is written, between your pre- and post-deploy commands. Anything else, such as migrations or a build, goes in your own commands."
          />
          <div className="mt-12 grid md:grid-cols-2 gap-5">
            {STACKS.map((s) => (
              <Card key={s.title} className="p-7">
                <div className="flex items-center gap-3">
                  <Terminal className="w-5 h-5 text-[#00DF8F]" aria-hidden="true" />
                  <h3 className="text-[17px] font-semibold text-white">{s.title}</h3>
                </div>
                <p className="mt-3 text-[14px] leading-relaxed text-zinc-500">{s.when}</p>
                <CheckList className="mt-5" items={s.does.map((d, i) => (typeof d === 'string' ? d : <span key={i}>{d}</span>))} />
              </Card>
            ))}
          </div>
        </Container>
      </Section>

      <Section id="connect" border>
        <Container>
          <SectionHeading eyebrow="Git, CI and chat" title="Start deploys and hear about them." />
          <div className="mt-12 grid sm:grid-cols-2 gap-5">
            {CONNECT.map((c) => (
              <Card key={c.title} className="p-7">
                <c.icon className="w-5 h-5 text-[#00DF8F]" aria-hidden="true" />
                <h3 className="mt-5 text-[17px] font-semibold text-white">{c.title}</h3>
                <p className="mt-2.5 text-[14.5px] leading-relaxed text-zinc-400">{c.text}</p>
              </Card>
            ))}
          </div>
          <div className="mt-10 flex flex-wrap gap-3">
            <ButtonLink to="/docs" tone="secondary" arrow>
              Setup guides
            </ButtonLink>
            <ButtonLink to="/contact?subject=Server%20question" tone="ghost">
              Not sure your server fits? Ask us
            </ButtonLink>
          </div>
        </Container>
      </Section>

      <CtaBand />
    </SiteLayout>
  )
}
