import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  FileText,
  FolderGit2,
  GitBranch,
  Rocket,
  RotateCcw,
  Server,
  Timer,
  TrendingUp,
  Users,
} from 'lucide-react'
import { LogModal } from '../components/LogModal'
import { QuickDeployModal } from '../components/QuickDeployModal'
import { RollbackModal } from '../components/RollbackModal'
import { useAuth } from '../context/AuthContext'
import { can } from '../utils/permissions'
import { api } from '../services/api'
import { Badge, Button, DeployStatus, EmptyState, Mono, PageHeader, Panel, Skeleton, Stat, TimeAgo, buttonClass, cx, table } from '../components/app/ui'

const listOf = (res) => (Array.isArray(res) ? res : res?.items ?? [])
const shortSha = (d) => (d.commitSha ?? d.requestedSha ?? '').slice(0, 7)
const POLL_MS = 15_000

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

/** First steps for a new workspace, ticked off from real data. */
function GettingStarted({ servers, projects, deployments, isAdmin }) {
  const steps = [
    { done: servers.length > 0, title: 'Connect a server', text: 'Any machine you can reach over SSH.', to: '/servers/create', cta: 'Add server', admin: true },
    { done: projects.length > 0, title: 'Create a project', text: 'Pick a repository and add a target on your server.', to: '/projects/new', cta: 'New project', admin: true },
    { done: deployments.length > 0, title: 'Run your first deploy', text: 'Deploy from the project page, or push to the branch.', to: '/projects', cta: 'Open projects' },
    { done: false, optional: true, title: 'Invite your team', text: 'Add deployers and viewers, and turn on two-factor sign-in.', to: '/users', cta: 'Invite people', admin: true },
  ]
  const done = steps.filter((s) => s.done).length
  return (
    <Panel title="Get set up" description={`${done} of ${steps.length - 1} steps done`}>
      <ol className="grid md:grid-cols-2 gap-3">
        {steps.map((s) => (
          <li key={s.title} className={cx('flex gap-3 rounded-lg border p-4', s.done ? 'border-app-line bg-app-raised/50' : 'border-app-line')}>
            {s.done ? (
              <CheckCircle2 className="w-5 h-5 text-app-ok shrink-0" aria-label="Done" />
            ) : (
              <Circle className="w-5 h-5 text-app-subtle shrink-0" aria-label="Not done yet" />
            )}
            <div className="min-w-0 flex-1">
              <div className={cx('text-[14px] font-medium', s.done ? 'text-app-muted line-through decoration-app-subtle' : 'text-app-fg')}>
                {s.title}
                {s.optional && <span className="ml-1.5 text-[12px] font-normal text-app-subtle">(optional)</span>}
              </div>
              <p className="mt-0.5 text-[13px] text-app-muted">{s.text}</p>
              {!s.done && (!s.admin || isAdmin) && (
                <Link to={s.to} className="mt-2 inline-flex items-center gap-1 text-[13px] font-medium text-app-accent-text hover:underline">
                  {s.cta} <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              )}
            </div>
          </li>
        ))}
      </ol>
    </Panel>
  )
}

function ServerHealth({ server }) {
  if (server.lastCheckOk === true) return <Badge tone="ok">Reachable</Badge>
  if (server.lastCheckOk === false) return <Badge tone="err">Last check failed</Badge>
  return <Badge>Not checked yet</Badge>
}

export function DashboardView() {
  const { user } = useAuth()
  const canDeploy = can(user?.role, 'deploy:create')
  const isAdmin = user?.role === 'ADMIN'

  const [loading, setLoading] = useState(true)
  const [projects, setProjects] = useState([])
  const [servers, setServers] = useState([])
  const [deployments, setDeployments] = useState([])
  const [dora, setDora] = useState(null)
  const [logFor, setLogFor] = useState(null)
  const [rollbackFor, setRollbackFor] = useState(null)
  const [quickDeploy, setQuickDeploy] = useState(false)

  const load = useCallback(async () => {
    const [p, s, d, m] = await Promise.allSettled([
      api('/projects'),
      api('/servers'),
      api('/deployments', { query: { limit: 12 } }),
      api('/telemetry/dora', { query: { timeframe: '30d' } }),
    ])
    if (p.status === 'fulfilled') setProjects(listOf(p.value))
    if (s.status === 'fulfilled') setServers(listOf(s.value))
    if (d.status === 'fulfilled') setDeployments(listOf(d.value))
    if (m.status === 'fulfilled') setDora(m.value)
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  // Refresh while the tab is visible, so running deploys move on their own.
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') load()
    }, POLL_MS)
    return () => clearInterval(id)
  }, [load])

  const running = deployments.filter((d) => d.status === 'RUNNING' || d.status === 'QUEUED')
  const failing = servers.filter((s) => s.lastCheckOk === false)
  const setupNeeded = !loading && (servers.length === 0 || projects.length === 0 || deployments.length === 0)

  // What the log and rollback dialogs expect.
  const forModal = useMemo(
    () => (d) => ({
      ...d,
      project: d.target?.project?.name ?? 'Project',
      server: d.target?.name ?? 'Target',
    }),
    [],
  )

  const firstName = (user?.name || '').split(' ')[0]

  return (
    <>
      <PageHeader
        title={firstName ? `${greeting()}, ${firstName}` : greeting()}
        description="What's deploying, what changed, and how your servers are doing."
        actions={
          <>
            {isAdmin && (
              <Button to="/projects/new" icon={FolderGit2}>
                New project
              </Button>
            )}
            {canDeploy && (
              <Button tone="primary" icon={Rocket} onClick={() => setQuickDeploy(true)} disabled={!projects.length}>
                Deploy
              </Button>
            )}
          </>
        }
      />

      <div className="space-y-6">
        {setupNeeded && <GettingStarted servers={servers} projects={projects} deployments={deployments} isAdmin={isAdmin} />}

        {/* Numbers from the last 30 days */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {loading ? (
            [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[118px] rounded-xl" />)
          ) : (
            <>
              <Stat label="Deploys, last 30 days" value={dora?.totalCount ?? 0} hint={dora ? `${dora.deploymentFrequency.value} a week` : null} icon={Rocket} to="/deployments" />
              <Stat
                label="Change failure rate"
                value={dora?.changeFailureRate?.value ?? '—'}
                hint="Deploys that failed or were rolled back"
                icon={TrendingUp}
                tone={dora && parseFloat(dora.changeFailureRate.value) > 15 ? 'warn' : undefined}
              />
              <Stat label="Time to recover" value={dora?.meanTimeToRecovery?.value ?? '—'} hint="From a failure to the next success" icon={Timer} />
              <Stat
                label="Servers"
                value={servers.length}
                hint={failing.length ? `${failing.length} failed their last check` : 'All reachable at last check'}
                icon={Server}
                tone={failing.length ? 'err' : undefined}
                to="/servers"
              />
            </>
          )}
        </div>

        <div className="grid xl:grid-cols-[minmax(0,1fr)_340px] gap-6 items-start">
          {/* Recent deploys */}
          <Panel
            title="Recent deploys"
            actions={
              <Link to="/deployments" className={buttonClass('ghost', 'sm')}>
                View all <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            }
            flush
          >
            {loading ? (
              <div className="p-5 space-y-3">
                {[0, 1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-9" />
                ))}
              </div>
            ) : deployments.length === 0 ? (
              <EmptyState icon={Rocket} title="No deploys yet">
                Deploys started by hand, by a push or from CI show up here with their status and log.
              </EmptyState>
            ) : (
              <div className={table.wrap}>
                <table className={table.table}>
                  <thead className={table.thead}>
                    <tr>
                      <th className={table.th}>Status</th>
                      <th className={table.th}>Project · target</th>
                      <th className={table.th}>Commit</th>
                      <th className={cx(table.th, 'hidden 2xl:table-cell')}>By</th>
                      <th className={table.th}>When</th>
                      <th className={table.th}>
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className={table.tbody}>
                    {deployments.map((d) => (
                      <tr key={d.id} className={table.tr}>
                        <td className={table.td}>
                          <DeployStatus status={d.status} />
                        </td>
                        <td className={table.td}>
                          <Link to={`/projects/${d.target?.project?.id}`} className="font-medium hover:underline whitespace-nowrap">
                            {d.target?.project?.name ?? 'Project'}
                          </Link>
                          <div className="text-[12.5px] text-app-subtle whitespace-nowrap">
                            {d.target?.name} · #{d.number}
                          </div>
                        </td>
                        <td className={cx(table.td, 'max-w-[280px]')}>
                          <div className="flex items-center gap-2 text-app-muted">
                            <GitBranch className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span className="truncate">{d.branch}</span>
                            {shortSha(d) && <Mono className="text-app-subtle">{shortSha(d)}</Mono>}
                          </div>
                          {d.commitMessage && <div className="truncate text-[12.5px] text-app-subtle">{d.commitMessage}</div>}
                        </td>
                        <td className={cx(table.td, 'hidden 2xl:table-cell text-app-muted whitespace-nowrap')}>
                          {d.trigger === 'WEBHOOK' ? 'Git push' : d.trigger === 'ROLLBACK' && !d.triggeredBy ? 'Auto-rollback' : d.triggeredBy?.name ?? 'API'}
                        </td>
                        <td className={cx(table.td, 'text-app-muted whitespace-nowrap')}>
                          <TimeAgo date={d.queuedAt} />
                        </td>
                        <td className={cx(table.td, 'text-right whitespace-nowrap')}>
                          {canDeploy && d.status === 'SUCCESS' && d.commitSha && (
                            <Button size="icon" tone="ghost" icon={RotateCcw} onClick={() => setRollbackFor(d)} aria-label={`Roll back to deploy #${d.number}`} title="Roll back to this deploy" />
                          )}
                          <Button size="icon" tone="ghost" icon={FileText} onClick={() => setLogFor(d)} aria-label={`Log for deploy #${d.number}`} title="View log" />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>

          <div className="space-y-6">
            <Panel title="Running now" flush>
              {running.length === 0 ? (
                <p className="px-5 py-6 text-[13.5px] text-app-muted">Nothing is deploying right now.</p>
              ) : (
                <ul className="divide-y divide-app-line">
                  {running.map((d) => (
                    <li key={d.id}>
                      <button type="button" onClick={() => setLogFor(d)} className="w-full px-5 py-3.5 text-left hover:bg-app-hover/60 cursor-pointer">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[14px] font-medium text-app-fg truncate">{d.target?.project?.name}</span>
                          <DeployStatus status={d.status} />
                        </div>
                        <div className="mt-0.5 text-[12.5px] text-app-subtle">
                          {d.target?.name} · {d.branch} · started <TimeAgo date={d.startedAt ?? d.queuedAt} />
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel
              title="Servers"
              actions={
                <Link to="/servers" className={buttonClass('ghost', 'sm')}>
                  All <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              }
              flush
            >
              {servers.length === 0 ? (
                <p className="px-5 py-6 text-[13.5px] text-app-muted">
                  No servers yet.{' '}
                  {isAdmin && (
                    <Link to="/servers/create" className="text-app-accent-text hover:underline">
                      Add one
                    </Link>
                  )}
                </p>
              ) : (
                <ul className="divide-y divide-app-line">
                  {servers.slice(0, 6).map((s) => (
                    <li key={s.id} className="px-5 py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-[14px] font-medium text-app-fg truncate">{s.name}</div>
                        <Mono className="text-app-subtle truncate block">
                          {s.username}@{s.host}
                        </Mono>
                      </div>
                      <ServerHealth server={s} />
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            {isAdmin && (
              <Link to="/users" className="flex items-center gap-3 rounded-xl border border-app-line bg-app-surface p-4 hover:border-app-line-strong transition-colors">
                <Users className="w-5 h-5 text-app-accent-text" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-medium text-app-fg">Team and roles</span>
                  <span className="block text-[12.5px] text-app-muted">Invite people, set roles, require two-factor sign-in</span>
                </span>
                <ArrowRight className="w-4 h-4 text-app-subtle" aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>
      </div>

      <LogModal
        isOpen={Boolean(logFor)}
        onClose={() => setLogFor(null)}
        deploymentId={logFor?.id}
        serviceName={logFor?.target?.project?.name}
        serverName={logFor?.target?.name}
        status={logFor?.status?.toLowerCase()}
        commitSha={logFor ? shortSha(logFor) : null}
      />
      <QuickDeployModal isOpen={quickDeploy} onClose={() => setQuickDeploy(false)} projects={projects} servers={servers} onDeploySuccess={load} />
      {rollbackFor && (
        <RollbackModal
          isOpen
          onClose={() => setRollbackFor(null)}
          deployment={forModal(rollbackFor)}
          onRollbackSuccess={(started) => {
            setRollbackFor(null)
            load()
            if (started?.id) setLogFor({ ...started, target: rollbackFor.target, branch: rollbackFor.branch })
          }}
        />
      )}
    </>
  )
}
