import { LegalLayout, LegalNote, LegalSection } from '../components/LegalLayout'

const SECTIONS = [
  { id: 'acceptance', title: 'Acceptance of Terms' },
  { id: 'byos-model', title: 'Bring Your Own Server' },
  { id: 'accounts', title: 'Accounts & Workspace Security' },
  { id: 'ssh-keys', title: 'SSH Keys, Secrets & Encryption' },
  { id: 'acceptable-use', title: 'Acceptable Use Policy' },
  { id: 'ownership', title: 'Intellectual Property' },
  { id: 'uptime-sla', title: 'Service Availability' },
  { id: 'billing', title: 'Plans, Usage & Quotas' },
  { id: 'liability', title: 'Limitation of Liability' },
  { id: 'termination', title: 'Termination & Suspension' },
  { id: 'governing-law', title: 'Governing Law & Contact' },
]

export function TermsOfService() {
  return (
    <LegalLayout
      title="Terms of Service"
      eyebrow="Legal"
      lead="Please read these Terms of Service carefully before connecting servers, deploying applications, or inviting team members to PortalOps."
      meta={['Effective November 1, 2026', 'Last updated December 17, 2026', 'Version 2.4.0']}
      sections={SECTIONS}
      related={[
        ['/privacy', 'Privacy Policy'],
        ['/security', 'Security'],
        ['/contact', 'Contact us'],
      ]}
    >
      <LegalSection id="acceptance" number={1} title="Acceptance of Terms">
        <p>
          By creating an account, registering an organization workspace, accessing the PortalOps Dashboard, or executing automated provisioning scripts
          provided by PortalOps (&quot;Service&quot;, &quot;we&quot;, &quot;our&quot;, or &quot;PortalOps&quot;), you (&quot;Customer&quot;, &quot;User&quot;, or
          &quot;You&quot;) agree to be bound by these Terms of Service and our Privacy Policy.
        </p>
        <p>
          If you are entering into this agreement on behalf of a company, organization, or other legal entity, you represent that you possess the
          authority to bind such entity. If you do not agree with any part of these terms, you must not access or use the Service.
        </p>
      </LegalSection>

      <LegalSection id="byos-model" number={2} title="Bring Your Own Server (BYOS) Model">
        <p>
          PortalOps operates strictly as an autonomous <strong>control plane</strong>. We provide deployment automation, orchestration tooling, webhooks, pipeline
          management, and telemetry dashboards.
        </p>
        <p>Infrastructure demarcation:</p>
        <ul>
          <li>
            <strong>Hosting Providers:</strong> Your servers are provisioned through third-party cloud providers (e.g., DigitalOcean, Hetzner, AWS,
            Linode, Vultr, or private bare-metal). You remain solely responsible for paying and maintaining your accounts with those providers.
          </li>
          <li>
            <strong>Operating System &amp; Data:</strong> You maintain primary administrative authority over your virtual machines, kernels, packages,
            filesystems, and databases.
          </li>
          <li>
            <strong>Independence:</strong> If the PortalOps control plane experiences scheduled downtime or network interruption, your already-deployed
            applications and websites running on your own servers remain 100% operational.
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="accounts" number={3} title="Accounts & Workspace Security">
        <p>To utilize the Service, you must register with a valid email address and secure credentials. Workspace admins are responsible for:</p>
        <ul>
          <li>Safeguarding login credentials and enforcing strong passwords across team members.</li>
          <li>Assigning appropriate Role-Based Access Controls (RBAC: Admin, Deployer, Viewer).</li>
          <li>Immediately revoking access or invite links when an authorized team member departs the organization.</li>
          <li>
            Promptly notifying PortalOps at <a href="mailto:security@portalops.online">security@portalops.online</a> upon discovering any compromised
            credential.
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="ssh-keys" number={4} title="SSH Keys, Secrets & Encryption">
        <p>PortalOps adheres to strict security and cryptographic hygiene:</p>
        <ul>
          <li>
            <strong>Keyless mode &amp; scoped sudoers:</strong> Automated one-line script onboarding requires zero root passwords. Direct SSH credentials
            are encrypted at rest with AES-256-GCM.
          </li>
          <li>
            <strong>AES-256-GCM encryption:</strong> All environment variables, server passwords, and private keys stored for deployment pipelines are
            encrypted at rest with AES-256-GCM. API tokens are stored only as one-way hashes.
          </li>
        </ul>
        <p>
          You are responsible for ensuring that any private repository tokens or webhook secrets configured in your workspace grant the minimum required
          scopes.
        </p>
      </LegalSection>

      <LegalSection id="acceptable-use" number={5} title="Acceptable Use Policy">
        <p>You agree not to misuse the PortalOps control plane or orchestrate activities that violate applicable laws. Prohibited actions include:</p>
        <ul>
          <li>Deploying or distributing malware, trojans, ransomware, or spyware.</li>
          <li>Using PortalOps runners or queues for unauthorized cryptocurrency mining.</li>
          <li>Conducting denial-of-service (DDoS) attacks, brute-force scans, or port fuzzing against third parties.</li>
          <li>Attempting to bypass tenant isolation boundaries, reverse engineer API controllers, or intercept neighbor traffic.</li>
          <li>Using automated provisioning setup scripts to compromise machines you do not legally own or have written permission to manage.</li>
        </ul>
        <LegalNote tone="warning">
          Violations of our Acceptable Use Policy result in immediate workspace suspension and revocation of all deployer credentials without refund.
        </LegalNote>
      </LegalSection>

      <LegalSection id="ownership" number={6} title="Intellectual Property & Code Ownership">
        <p>
          <strong>Your Content:</strong> You retain 100% intellectual property rights, ownership, and copyright over all source code, database tables,
          configuration scripts, and assets you build or deploy using PortalOps. PortalOps claims zero ownership over your software applications.
        </p>
        <p>
          <strong>Platform IP:</strong> PortalOps, its source code, UI designs, proprietary orchestration algorithms, trademarks, and logos are the
          intellectual property of PortalOps Control Plane and its licensors.
        </p>
      </LegalSection>

      <LegalSection id="uptime-sla" number={7} title="Service Availability & Control Plane SLA">
        <p>
          We strive for 99.9% uptime across the PortalOps control plane, queue workers, and webhook dispatchers. However, scheduled maintenance, upstream
          network outages, or DDoS events may occasionally cause transient dashboard unavailability.
        </p>
        <p>
          Because PortalOps operates under the BYOS architecture,{' '}
          <strong>your running production sites and servers are never hosted on PortalOps infrastructure</strong>. If our web dashboard is offline, your
          websites, background worker daemons, and database services running on your Hetzner, AWS, or DigitalOcean servers continue running
          uninterrupted.
        </p>
      </LegalSection>

      <LegalSection id="billing" number={8} title="Plans, Usage & Operational Quotas">
        <p>
          Platform features are provided according to workspace operational limits, including concurrent deployment workers, server connections, team seats,
          and build pipeline throughput.
        </p>
        <ul>
          <li>Workspace limits depend on your plan (Free, Trial, Pro or Enterprise) and are shown on the Billing page of your workspace.</li>
          <li>Paid plans are billed through our payment processor, Paystack. PortalOps does not store your card details.</li>
          <li>
            Your third-party cloud infrastructure costs (such as compute, storage, and bandwidth billed directly by Hetzner, AWS, or DigitalOcean) are
            independently managed by you through your provider accounts.
          </li>
          <li>PortalOps reserves the right to enforce fair-use limits on pipeline queuing to prevent abuse and maintain cluster stability.</li>
        </ul>
      </LegalSection>

      <LegalSection id="liability" number={9} title="Limitation of Liability & Warranty Disclaimer">
        <p className="uppercase text-[14px] tracking-wide text-zinc-400">
          The service is provided on an &quot;as is&quot; and &quot;as available&quot; basis without warranties of any kind, whether express or implied.
          To the maximum extent permitted by law, PortalOps disclaims all warranties, including merchantability, fitness for a particular purpose, and
          non-infringement.
        </p>
        <p className="uppercase text-[14px] tracking-wide text-zinc-400">
          PortalOps shall not be liable for any indirect, incidental, special, consequential, or punitive damages, including loss of profits, data, use,
          or goodwill, arising from:
        </p>
        <ul>
          <li>Faulty custom deploy scripts, migrations, or application code executed on your server targets.</li>
          <li>Outages, billing disputes, or data loss originating from your third-party cloud hosting providers.</li>
          <li>Accidental destruction of databases or files caused by customer deployment instructions or rollbacks.</li>
        </ul>
      </LegalSection>

      <LegalSection id="termination" number={10} title="Termination & Workspace Suspension">
        <p>
          You may terminate your account at any time by contacting us at <a href="mailto:support@portalops.online">support@portalops.online</a>. Upon
          termination:
        </p>
        <ul>
          <li>Your encrypted environment variables, tokens, and automated deployment queues will be permanently purged.</li>
          <li>PortalOps SSH deploy keys will remain on your servers until you remove them or revoke the deploy user.</li>
          <li>
            PortalOps reserves the right to suspend or terminate accounts that violate our Acceptable Use Policy or fail to remediate critical security
            threats within 48 hours of notification.
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="governing-law" number={11} title="Governing Law & Contact Information">
        <p>
          These Terms shall be governed by and construed in accordance with the laws of the jurisdiction in which PortalOps operates, without regard to
          its conflict of law provisions.
        </p>
        <p>Questions about these Terms? Contact our compliance and legal team:</p>
        <ul>
          <li>
            Legal: <a href="mailto:legal@portalops.online">legal@portalops.online</a>
          </li>
          <li>
            Support: <a href="mailto:support@portalops.online">support@portalops.online</a>
          </li>
        </ul>
      </LegalSection>
    </LegalLayout>
  )
}
