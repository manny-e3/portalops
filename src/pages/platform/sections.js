// The platform console's sections: the sidebar shows them under their group, PlatformAdminView
// renders them. The current one is in the URL: /platform-admin?section=<id> (no section = overview).
import {
  BarChart3,
  Building2,
  CreditCard,
  Eye,
  Gauge,
  Globe,
  HardDrive,
  Inbox,
  LayoutDashboard,
  Megaphone,
  Rocket,
  Settings2,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react'

export const GROUPS = [
  { id: 'monitor', label: 'Monitor' },
  { id: 'customers', label: 'Customers' },
  { id: 'revenue', label: 'Revenue' },
  { id: 'governance', label: 'Governance' },
]

export const SECTIONS = [
  { id: 'overview', group: 'monitor', label: 'Overview', icon: LayoutDashboard, desc: 'Totals, what needs attention, and trends.' },
  { id: 'operations', group: 'monitor', label: 'Operations', icon: Gauge, desc: 'Queue, workers, stuck deploys and stale locks.' },
  { id: 'deployments', group: 'monitor', label: 'Deployments', icon: Rocket, desc: 'Deploys across all workspaces.' },
  { id: 'system', group: 'monitor', label: 'System', icon: HardDrive, desc: 'Health checks and database backups.' },

  { id: 'workspaces', group: 'customers', label: 'Workspaces', icon: Building2, desc: 'Every workspace: plan, usage, status and notes.' },
  { id: 'users', group: 'customers', label: 'People', icon: Users, desc: 'Every account, its workspace and platform role.' },
  { id: 'support', group: 'customers', label: 'Support', icon: Inbox, desc: 'Messages from the contact form.' },
  { id: 'comms', group: 'customers', label: 'Communications', icon: Megaphone, desc: 'In-app announcements and email to workspace admins.' },

  { id: 'billing', group: 'revenue', label: 'Billing', icon: CreditCard, desc: 'Subscriptions and payments, late payments, cancellations and trials ending.' },
  { id: 'growth', group: 'revenue', label: 'Growth', icon: TrendingUp, desc: 'Onboarding funnel, stalled workspaces and pending invitations.' },
  { id: 'website', group: 'revenue', label: 'Website analytics', icon: Globe, desc: 'Visitors to the public site: how they found it (search, social, campaigns), where they are and the pages they view.' },
  { id: 'reports', group: 'revenue', label: 'Reports', icon: BarChart3, desc: 'Revenue, subscriptions and usage per workspace.' },

  { id: 'access', group: 'governance', label: 'Support access', icon: Eye, desc: 'Every time staff viewed a workspace as support: who, which workspace, why and for how long.' },
  { id: 'audit', group: 'governance', label: 'Audit log', icon: ShieldCheck, desc: 'Everything that happened, across every workspace.' },
  { id: 'settings', group: 'governance', label: 'Settings', icon: Settings2, desc: 'Sign-up, blocked domains, rate limits, feature flags, payments and plan limits.' },
]

export const sectionById = (id) => SECTIONS.find((s) => s.id === id) ?? SECTIONS[0]
export const sectionPath = (id) => (id === 'overview' ? '/platform-admin' : `/platform-admin?section=${id}`)
