import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AlertOctagon, AlertTriangle, Building2, Crown, Info, RefreshCw, Rocket, Server, ShieldAlert, Users } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { platformApi } from '../services/platform.api'
import { WorkspacesTab } from './platform/WorkspacesTab'
import { UsersTab } from './platform/UsersTab'
import { DeploymentsTab } from './platform/DeploymentsTab'
import { AuditTab } from './platform/AuditTab'
import { SystemTab } from './platform/SystemTab'
import { OperationsTab } from './platform/OperationsTab'
import { GrowthTab } from './platform/GrowthTab'
import { SupportTab } from './platform/SupportTab'
import { CommunicationsTab } from './platform/CommunicationsTab'
import { SettingsTab } from './platform/SettingsTab'
import { ReportsTab } from './platform/ReportsTab'
import { WebsiteTab } from './platform/WebsiteTab'
import { BillingTab } from './platform/BillingTab'
import { SupportAccessTab } from './platform/SupportAccessTab'
import { ColumnChart } from './platform/ColumnChart'
import { ErrorBox, Loading, Pill, card } from './platform/shared'
import { sectionById, sectionPath } from './platform/sections'

function Kpi({ label, icon: Icon, value, children }) {
  return (
    <div className={`p-4 ${card}`}>
      <div className="flex items-center justify-between text-xs text-zinc-500">
        <span>{label}</span>
        <Icon className="w-4 h-4 text-[#005459]" />
      </div>
      <div className="text-2xl font-bold text-zinc-900 dark:text-zinc-50 mt-1.5">{value}</div>
      <div className="flex items-center gap-2 text-[11px] text-zinc-500 mt-1 font-mono">{children}</div>
    </div>
  )
}

const SEVERITY = {
  critical: { icon: AlertOctagon, cls: 'border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300', label: 'Critical' },
  warning: { icon: AlertTriangle, cls: 'border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300', label: 'Warning' },
  info: { icon: Info, cls: 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 text-zinc-700 dark:text-zinc-300', label: 'Note' },
}

/** "Needs attention": each item says what is wrong and opens the section that fixes it. */
function Attention({ items, onOpen }) {
  if (!items?.length) {
    return <div className={`${card} p-3 text-xs text-zinc-500`}>Nothing needs attention right now.</div>
  }
  return (
    <ul className="space-y-1.5" aria-label="Needs attention">
      {items.map((a) => {
        const sev = SEVERITY[a.severity] ?? SEVERITY.info
        const Icon = sev.icon
        return (
          <li key={a.kind}>
            <button type="button" onClick={() => onOpen(a.tab)} className={`w-full text-left px-3 py-2 rounded-lg border text-xs flex items-center gap-2 cursor-pointer hover:opacity-90 ${sev.cls}`}>
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="font-semibold">{sev.label}:</span>
              <span>{a.message}</span>
              <span className="ml-auto underline text-[11px] whitespace-nowrap">Open {sectionById(a.tab).label}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** Deploys per day and new workspaces per week, from the overview's trends. */
function Trends({ trends }) {
  if (!trends) return null
  const short = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' })
  return (
    <div className="grid md:grid-cols-2 gap-4">
      <div className={`${card} p-4`}>
        <ColumnChart
          title="Deploys per day (14 days)"
          unit="deploys"
          data={trends.deploysPerDay.map((d) => ({
            label: short(d.day),
            value: d.total,
            detail: d.total ? `${d.success} succeeded, ${d.failed} failed` : null,
          }))}
        />
      </div>
      <div className={`${card} p-4`}>
        <ColumnChart
          title="New workspaces per week (8 weeks)"
          unit="workspaces"
          data={trends.signupsPerWeek.map((w) => ({
            label: `wk of ${short(w.weekStart)}`,
            value: w.workspaces,
            detail: `${w.people} new people`,
          }))}
        />
      </div>
    </div>
  )
}

/** Shown instead of the console when the server says 2FA must be turned on first. */
function MfaGate() {
  return (
    <div className={`max-w-lg mx-auto mt-10 p-6 ${card} space-y-3 text-center`}>
      <ShieldAlert className="w-8 h-8 text-amber-500 mx-auto" />
      <h1 className="text-lg font-bold text-zinc-900 dark:text-zinc-50">Turn on two-factor sign-in first</h1>
      <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
        The platform console can see every workspace, so it only opens for staff who sign in with a code from an
        authenticator app as well as a password.
      </p>
      <Link
        to="/profile?tab=security"
        className="inline-flex h-9 px-4 items-center rounded-[6px] bg-[#005459] hover:bg-[#0B5459] text-white text-xs font-semibold"
      >
        Set up two-factor sign-in
      </Link>
    </div>
  )
}

/**
 * Platform console: oversight across every workspace. What each person can do depends on their
 * platform role (READONLY, SUPPORT, OWNER); the server enforces the same rules.
 */
export function PlatformAdminView() {
  const { platformRole } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const section = sectionById(params.get('section'))
  const tab = section.id
  const openSection = (id) => navigate(sectionPath(id))
  const [overview, setOverview] = useState(null)
  const [error, setError] = useState(null)
  const [gate, setGate] = useState(null)
  const [refreshing, setRefreshing] = useState(false)

  const loadOverview = useCallback(async () => {
    setRefreshing(true)
    try {
      setOverview(await platformApi.getOverview())
      setError(null)
    } catch (err) {
      if (err.code === 'MFA_REQUIRED') setGate('mfa')
      else if (err.code === 'PLATFORM_ROLE_REQUIRED') navigate('/dashboard', { replace: true })
      else setError(err.message)
    } finally {
      setRefreshing(false)
    }
  }, [navigate])

  useEffect(() => {
    if (!platformRole) {
      navigate('/dashboard', { replace: true })
      return
    }
    loadOverview()
  }, [platformRole, navigate, loadOverview])

  if (gate === 'mfa') return <MfaGate />

  const m = overview?.metrics
  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">{section.label}</h1>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 inline-flex items-center gap-1">
              <Crown className="w-3 h-3 text-amber-500" />
              {platformRole}
            </span>
          </div>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            {section.desc} Changes need a reason and are kept in the audit log.
          </p>
        </div>
        {tab === 'overview' && (
        <button
          type="button"
          onClick={loadOverview}
          disabled={refreshing}
          className="h-[36px] px-3 rounded-[6px] bg-white dark:bg-[#141820] hover:bg-zinc-50 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 text-xs font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-[#005459]' : ''}`} />
          Refresh
        </button>
        )}
      </div>

      <ErrorBox error={error} />

      {!overview && !error ? (
        <Loading label="Loading platform overview…" />
      ) : tab !== 'overview' ? null : (
        m && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <Kpi label="Workspaces" icon={Building2} value={m.totalOrganizations}>
              <span className="text-emerald-600 dark:text-emerald-400">{m.activeOrganizations} active</span>
              <span>·</span>
              <span className={m.suspendedOrganizations ? 'text-rose-600 dark:text-rose-400' : ''}>{m.suspendedOrganizations} suspended</span>
            </Kpi>
            <Kpi label="People" icon={Users} value={m.totalUsers}>
              <span>{overview.trends?.activeUsers7d ?? 0} signed in this week</span>
              <span>·</span>
              <span className="text-emerald-600 dark:text-emerald-400">{m.activeUsers} active</span>
              <span>·</span>
              <span className={m.suspendedUsers ? 'text-rose-600 dark:text-rose-400' : ''}>{m.suspendedUsers} suspended</span>
            </Kpi>
            <Kpi label="Deployments" icon={Rocket} value={m.totalDeployments}>
              <span>{m.deploys24h} in 24 h</span>
              <span>·</span>
              {m.successRate24h === null ? (
                <span>none finished</span>
              ) : (
                <span className={m.successRate24h < 80 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}>
                  {m.successRate24h}% succeeded
                </span>
              )}
              {m.runningOrQueuedDeployments > 0 && <Pill tone="teal">{m.runningOrQueuedDeployments} running</Pill>}
            </Kpi>
            <Kpi label="Servers and projects" icon={Server} value={m.totalServers}>
              <span>servers</span>
              <span>·</span>
              <span>{m.totalProjects} projects</span>
            </Kpi>
          </div>
        )
      )}

      {overview && tab === 'overview' && (
        <>
          <Attention items={overview.attention} onOpen={openSection} />
          <Trends trends={overview.trends} />
        </>
      )}

      {overview && (
        <>
          {tab === 'workspaces' && <WorkspacesTab platformRole={platformRole} onChanged={loadOverview} />}
          {tab === 'users' && <UsersTab platformRole={platformRole} />}
          {tab === 'deployments' && <DeploymentsTab />}
          {tab === 'operations' && <OperationsTab platformRole={platformRole} />}
          {tab === 'growth' && <GrowthTab />}
          {tab === 'audit' && <AuditTab platformRole={platformRole} />}
          {tab === 'system' && <SystemTab platformRole={platformRole} />}
          {tab === 'support' && <SupportTab platformRole={platformRole} />}
          {tab === 'comms' && <CommunicationsTab platformRole={platformRole} />}
          {tab === 'settings' && <SettingsTab platformRole={platformRole} />}
          {tab === 'reports' && <ReportsTab platformRole={platformRole} />}
          {tab === 'website' && <WebsiteTab platformRole={platformRole} />}
          {tab === 'billing' && <BillingTab platformRole={platformRole} />}
          {tab === 'access' && <SupportAccessTab platformRole={platformRole} />}
        </>
      )}
    </div>
  )
}
