import { LegalLayout, LegalNote, LegalSection } from '../components/LegalLayout'

const SECTIONS = [
  { id: 'overview', title: 'Overview & Scope' },
  { id: 'data-collected', title: 'Information We Collect' },
  { id: 'data-not-collected', title: 'What We Do Not Collect' },
  { id: 'data-use', title: 'How We Use Your Data' },
  { id: 'encryption-security', title: 'Encryption & Security' },
  { id: 'cookies', title: 'Cookies & Browser Storage' },
  { id: 'subprocessors', title: 'Third-Party Subprocessors' },
  { id: 'data-retention', title: 'Data Retention & Deletion' },
  { id: 'user-rights', title: 'GDPR & CCPA Rights' },
  { id: 'contact', title: 'Contact' },
]

const SUBPROCESSORS = [
  ['Cloudflare, Inc.', 'DDoS protection, DNS & edge CDN', 'Global Anycast', 'SOC 2, ISO 27001'],
  ['Hetzner Online GmbH', 'Control plane database & queue servers', 'Germany & Finland', 'GDPR, ISO 27001'],
  ['Hostinger / Resend', 'Transactional email delivery & confirmations', 'EU / US', 'GDPR Compliant'],
  ['Paystack', 'Subscription payments for paid plans', 'Nigeria / global', 'See provider’s policy'],
  ['Google LLC', 'Google sign-in; Gemini API for AI deploy diagnosis and release notes', 'Global', 'See provider’s policy'],
  ['GitHub, Inc.', 'GitHub sign-in, repository access and push webhooks', 'US / global', 'See provider’s policy'],
]

function DataItem({ title, children }) {
  return (
    <li>
      <strong>{title}:</strong> {children}
    </li>
  )
}

export function PrivacyPolicy() {
  return (
    <LegalLayout
      title="Privacy Policy"
      eyebrow="Legal"
      lead="We collect the minimum information needed to run your deployments, and we never intercept or store your end users’ traffic."
      meta={['Effective November 1, 2026', 'Last updated December 18, 2026', 'GDPR & CCPA']}
      sections={SECTIONS}
      related={[
        ['/terms', 'Terms of Service'],
        ['/security', 'Security'],
        ['/contact', 'Contact us'],
      ]}
    >
      <LegalSection id="overview" number={1} title="Privacy Overview & Scope">
        <p>
          This Privacy Policy outlines how PortalOps (&quot;we&quot;, &quot;our&quot;, or &quot;the Service&quot;) collects, uses, and safeguards
          information when you register an account, configure servers, manage deployment pipelines, and communicate with our team.
        </p>
        <p>
          PortalOps operates under the <strong>Bring Your Own Server (BYOS)</strong> model. Because your applications, websites, and database storage
          run exclusively on your own servers (such as Hetzner, AWS, DigitalOcean, or bare metal),{' '}
          <strong>we do not collect, intercept, inspect, or sell data belonging to your end users or application visitors</strong>.
        </p>
      </LegalSection>

      <LegalSection id="data-collected" number={2} title="Information We Collect">
        <p>We only collect information essential for connecting your servers, maintaining your team workspace, and running your deployments:</p>
        <ul>
          <DataItem title="Account profile data">
            Full name, email address, hashed passwords (Argon2id), organization name, and workspace membership roles. If you sign in with Google or
            GitHub, the ID of that account. If you turn on two-factor sign-in, an encrypted authenticator secret and hashed recovery codes.
          </DataItem>
          <DataItem title="Server connection details">
            Server hostname or IP address, SSH port and username, the server’s SSH host key fingerprint, and the SSH private key or password you
            provide (encrypted).
          </DataItem>
          <DataItem title="Deployment logs">
            Build output (stdout/stderr), commit hashes and messages, branch names, and deployment durations.
          </DataItem>
          <DataItem title="Encrypted environment secrets">
            Environment variables, webhook secrets, and chat notification webhook URLs you configure. Encrypted at rest using the AES-256-GCM
            authenticated cipher.
          </DataItem>
          <DataItem title="Billing data">
            For paid plans: your plan, subscription status, payment amounts, dates and references, and the billing email address. Card details are
            entered with Paystack and never reach PortalOps.
          </DataItem>
          <DataItem title="Activity and support records">
            An audit log of actions in your workspace, including the IP address each came from, and messages you send us through the contact form.
          </DataItem>
          <DataItem title="Visits to our website">
            When you browse our public website (not the signed-in console): the pages you view, the website or link that brought you here (its
            address without the query string) and any campaign tags in that link, your IP address and the approximate location we look up from
            it on our own servers (country, region, city), your browser and device type, language and screen size, and whether the visit ended in
            a sign-up. We use this to see how people find PortalOps and which pages help them. Nothing is recorded if your browser sends Do Not
            Track or Global Privacy Control, and no cookie is used.
          </DataItem>
        </ul>
      </LegalSection>

      <LegalSection id="data-not-collected" number={3} title="What We Do Not Collect">
        <p>Our architecture enforces hard technical limits:</p>
        <ul>
          <li>
            <strong>No root access required:</strong> The one-line setup script creates a dedicated non-root deploy user, so you never need to give us a
            root password. If you choose to connect with a password instead of a key, it is encrypted at rest.
          </li>
          <li>
            <strong>No customer application traffic:</strong> Web requests made by visitors to your sites connect directly to your server IP or your
            Cloudflare proxy. They never touch PortalOps infrastructure.
          </li>
          <li>
            <strong>No customer database records:</strong> We do not inspect, query, or store records from your customer databases (MySQL, PostgreSQL,
            MongoDB, Redis).
          </li>
          <li>
            <strong>No repository retention:</strong> Your source code repositories are cloned directly into your own target server directories.
            PortalOps never caches or stores your codebase on its control plane.
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="data-use" number={4} title="How We Use Your Data">
        <p>We use collected information solely to:</p>
        <ul>
          <li>Authenticate your identity and manage team workspace memberships.</li>
          <li>Dispatch deployment commands across your target servers via secure SSH.</li>
          <li>Start deployments when we receive authenticated Git push webhooks.</li>
          <li>Show deployment metrics, such as deploy frequency and failure rate, in your console dashboard.</li>
          <li>
            On plans with AI features, send the log of a failed deployment (and, when you ask for release notes, the commit messages) to Google’s
            Gemini API to produce a diagnosis or notes.
          </li>
          <li>Detect malicious activities, unauthorized access attempts, and enforce tenant rate-limiting.</li>
          <li>
            Send transactional notifications (e.g., failed builds, email confirmations, password resets) and the deploy alerts you set up in Slack,
            Microsoft Teams or Discord.
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="encryption-security" number={5} title="Encryption & Security Standards">
        <p>All data handled by PortalOps is protected in accordance with industry best practices:</p>
        <ul>
          <li>
            <strong>Encryption in transit:</strong> All HTTPS traffic to the PortalOps web console and API endpoints requires TLS 1.3 with modern AEAD
            cipher suites (Perfect Forward Secrecy). Unencrypted HTTP is permanently rejected with HSTS.
          </li>
          <li>
            <strong>Encryption at rest:</strong> Stored environment variables, provider credentials, and SSH keys are encrypted using AES-256-GCM. The
            initialization vectors (IVs) and authentication tags ensure tamper-evident ciphertext.
          </li>
          <li>
            <strong>Password hashing:</strong> User authentication utilizes Argon2id with recommended memory-hard cost parameters (m=65536, t=3, p=4) and
            cryptographically random unique salts.
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="cookies" number={6} title="Cookies & Browser Storage">
        <p>PortalOps does not use third-party tracking or advertising cookies. We only use essential cookies and browser storage:</p>
        <ul>
          <li>
            <code>access_token</code>, <code>refresh_token</code> and <code>csrf_token</code> cookies keep you signed in and protect your requests
            against cross-site forgery.
          </li>
          <li>
            <code>deploy_portal_token</code> and <code>deploy_portal_refresh_token</code> in local storage hold the same session for browsers that
            block cookies.
          </li>
          <li>
            <code>deploy_portal_user</code> caches your profile so the console loads quickly.
          </li>
          <li>
            <code>portal_theme</code> stores your preference for the light or dark theme.
          </li>
          <li>
            <code>po_visit</code> in session storage holds a random ID for your current visit to our website, so its page views are counted
            together. It is deleted when you close the tab and replaced after 30 minutes without activity.
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="subprocessors" number={7} title="Third-Party Subprocessors">
        <p>We only partner with infrastructure providers that maintain strict data processing standards:</p>
        <div className="mt-5 overflow-x-auto rounded-xl border border-white/[0.08]">
          <table className="w-full text-left text-[14px]">
            <thead className="bg-white/[0.03] text-zinc-300">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">Subprocessor</th>
                <th scope="col" className="px-4 py-3 font-semibold">Purpose</th>
                <th scope="col" className="px-4 py-3 font-semibold">Location</th>
                <th scope="col" className="px-4 py-3 font-semibold">Compliance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-zinc-400">
              {SUBPROCESSORS.map(([name, purpose, where, compliance]) => (
                <tr key={name}>
                  <td className="px-4 py-3 text-white">{name}</td>
                  <td className="px-4 py-3">{purpose}</td>
                  <td className="px-4 py-3">{where}</td>
                  <td className="px-4 py-3">{compliance}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </LegalSection>

      <LegalSection id="data-retention" number={8} title="Data Retention & Deletion">
        <p>We retain your metadata only as long as your workspace account is active:</p>
        <ul>
          <li>
            <strong>Account termination:</strong> When your workspace is deleted, all associated server records, encrypted environment secrets, and
            webhook tokens are permanently purged within 24 hours.
          </li>
          <li>
            <strong>Deployment logs:</strong> Log lines are deleted after 90 days by default, or sooner if your workspace admins choose a shorter period.
            Deployment records and the audit log are kept while your workspace exists.
          </li>
          <li>
            <strong>Website visits:</strong> Records of visits to our public website, including IP addresses and locations, are deleted after 90
            days.
          </li>
          <li>
            <strong>Server autonomy:</strong> Deleting a server from PortalOps does not destroy your underlying cloud machine. It simply deletes our
            connection credentials.
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="user-rights" number={9} title="GDPR & CCPA User Rights">
        <p>Under the General Data Protection Regulation (GDPR) and California Consumer Privacy Act (CCPA), you have the right to:</p>
        <ul>
          <li>Request access to the personal data we maintain about you.</li>
          <li>Request rectification of inaccurate or outdated information.</li>
          <li>Request permanent deletion (&quot;Right to be Forgotten&quot;) of your account data.</li>
          <li>Request data portability in standard JSON machine-readable format.</li>
          <li>Withdraw consent for optional transactional notifications at any time.</li>
        </ul>
      </LegalSection>

      <LegalSection id="contact" number={10} title="Contact Our Data Protection Officer">
        <p>If you have questions, concerns, or requests regarding this Privacy Policy or your rights under GDPR/CCPA, contact our security and privacy team:</p>
        <LegalNote>
          <div className="space-y-1">
            <div>
              Data Protection Officer: <a href="mailto:dpo@portalops.online" className="text-[#00DF8F] hover:underline">dpo@portalops.online</a>
            </div>
            <div>
              Privacy &amp; Compliance: <a href="mailto:privacy@portalops.online" className="text-[#00DF8F] hover:underline">privacy@portalops.online</a>
            </div>
            <div>
              Security Operations: <a href="mailto:security@portalops.online" className="text-[#00DF8F] hover:underline">security@portalops.online</a>
            </div>
          </div>
        </LegalNote>
      </LegalSection>
    </LegalLayout>
  )
}
