import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Rocket, RefreshCw, Search, FileText, RotateCcw, GitBranch, Redo2 } from 'lucide-react'
import { LogModal } from '../components/LogModal'
import { RollbackModal } from '../components/RollbackModal'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { can } from '../utils/permissions'
import { api } from '../services/api'
import { PageHeader, Panel, EmptyState, Alert, Button, DeployStatus, Mono, TimeAgo, Skeleton, inputClass, selectClass, table, cx } from '../components/app/ui'

const STATUSES = [
  ['', 'Any status'],
  ['RUNNING', 'Running'],
  ['QUEUED', 'Queued'],
  ['SUCCESS', 'Succeeded'],
  ['FAILED', 'Failed'],
  ['CANCELLED', 'Cancelled'],
]
const TRIGGERS = [
  ['', 'Any trigger'],
  ['MANUAL', 'Started by hand'],
  ['WEBHOOK', 'Git push'],
  ['ROLLBACK', 'Rollback'],
]

const shortSha = (d) => (d.commitSha ?? d.requestedSha)?.slice(0, 7)

function duration(d) {
  if (!d.startedAt || !d.finishedAt) return null
  const s = Math.round((new Date(d.finishedAt) - new Date(d.startedAt)) / 1000)
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`
}

function triggerLabel(d) {
  if (d.trigger === 'WEBHOOK') return 'Git push'
  if (d.trigger === 'ROLLBACK') return d.triggeredBy ? `Rollback by ${d.triggeredBy.name}` : 'Auto-rollback'
  return d.triggeredBy?.name ?? 'API token'
}

export function DeploymentsView() {
  const { role } = useAuth()
  const { addToast } = useToast()
  const canRollback = can(role, 'deploy:rollback')
  const canRetry = can(role, 'deploy:create')

  const [projects, setProjects] = useState([])
  const [filters, setFilters] = useState({ status: '', trigger: '', projectId: '' })
  const [query, setQuery] = useState('')
  const [items, setItems] = useState([])
  const [nextCursor, setNextCursor] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState(null)
  const [logFor, setLogFor] = useState(null)
  const [rollbackFor, setRollbackFor] = useState(null)

  useEffect(() => {
    api('/projects', { query: { limit: 100 } })
      .then((res) => setProjects(Array.isArray(res) ? res : res?.items ?? []))
      .catch(() => {})
  }, [])

  const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v))

  const load = useCallback(
    async (cursor) => {
      cursor ? setLoadingMore(true) : setLoading(true)
      setError(null)
      try {
        const res = await api('/deployments', { query: { limit: 50, ...params, ...(cursor && { cursor }) } })
        const page = (Array.isArray(res) ? res : res?.items ?? []).filter(Boolean)
        setItems((prev) => (cursor ? [...prev, ...page] : page))
        setNextCursor(res?.nextCursor ?? null)
      } catch (err) {
        setError(err.message || 'Could not load deploys.')
      } finally {
        setLoading(false)
        setLoadingMore(false)
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filters.status, filters.trigger, filters.projectId],
  )

  useEffect(() => {
    load()
  }, [load])

  // Keep running deploys fresh while the page is visible.
  const anyActive = items.some((d) => d.status === 'RUNNING' || d.status === 'QUEUED')
  useEffect(() => {
    if (!anyActive) return
    const t = setInterval(() => document.visibilityState === 'visible' && load(), 10000)
    return () => clearInterval(t)
  }, [anyActive, load])

  const handleRetry = async ({ id }) => {
    const started = await api(`/deployments/${id}/retry`, { method: 'POST' })
    addToast({ type: 'success', title: 'Deploy started again', desc: started?.number ? `Deploy #${started.number} is queued.` : undefined })
    load()
    if (started?.id) setLogFor(started)
  }

  const retryFromRow = async (d) => {
    try {
      await handleRetry(d)
    } catch (err) {
      addToast({ type: 'error', title: 'Could not retry', desc: err.message })
    }
  }

  const q = query.trim().toLowerCase()
  const shown = q
    ? items.filter((d) => [d.target?.project?.name, d.target?.name, d.branch, d.commitSha, d.commitMessage, d.triggeredBy?.name, String(d.number)].some((v) => v?.toLowerCase().includes(q)))
    : items
  const filtered = Object.values(filters).some(Boolean)
  const setFilter = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value }))

  return (
    <div>
      <PageHeader
        title="Deployments"
        description="Every deploy in this workspace, newest first, with its log."
        actions={
          <Button icon={RefreshCw} onClick={() => load()} disabled={loading}>
            Refresh
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[220px] max-w-[360px]">
          <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-app-subtle" aria-hidden="true" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search loaded deploys" aria-label="Search loaded deploys" className={cx(inputClass, 'pl-8')} />
        </div>
        <div className="w-[180px]">
          <select value={filters.projectId} onChange={setFilter('projectId')} aria-label="Project" className={selectClass}>
          <option value="">All projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        </div>
        <div className="w-[180px]">
          <select value={filters.status} onChange={setFilter('status')} aria-label="Status" className={selectClass}>
          {STATUSES.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
        </div>
        <div className="w-[180px]">
          <select value={filters.trigger} onChange={setFilter('trigger')} aria-label="Trigger" className={selectClass}>
          {TRIGGERS.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
        </div>
        {filtered && (
          <Button size="sm" tone="ghost" onClick={() => setFilters({ status: '', trigger: '', projectId: '' })}>
            Clear filters
          </Button>
        )}
      </div>

      {error && (
        <Alert tone="err" className="mb-4" action={<Button size="sm" onClick={() => load()}>Try again</Button>}>
          {error}
        </Alert>
      )}

      <Panel flush>
        {loading ? (
          <div className="p-5 space-y-3">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-10" />
            ))}
          </div>
        ) : shown.length === 0 ? (
          <EmptyState icon={Rocket} title={filtered || q ? 'No deploys match' : 'No deploys yet'}>
            {filtered || q
              ? 'Try other filters. Search only looks at the deploys loaded on this page.'
              : 'Deploys started by hand, by a git push or from CI appear here with their status and log.'}
          </EmptyState>
        ) : (
          <div className={table.wrap}>
            <table className={table.table}>
              <thead className={table.thead}>
                <tr>
                  <th className={table.th}>Status</th>
                  <th className={table.th}>Project · target</th>
                  <th className={table.th}>Commit</th>
                  <th className={table.th}>Trigger</th>
                  <th className={table.th}>Started</th>
                  <th className={table.th}>Took</th>
                  <th className={table.th}>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className={table.tbody}>
                {shown.map((d) => (
                  <tr key={d.id} className={table.tr}>
                    <td className={table.td}>
                      <DeployStatus status={d.status} />
                    </td>
                    <td className={table.td}>
                      {d.target?.project?.id ? (
                        <Link to={`/projects/${d.target.project.id}`} className="font-medium hover:underline whitespace-nowrap">
                          {d.target.project.name}
                        </Link>
                      ) : (
                        <span className="font-medium">Project</span>
                      )}
                      <div className="text-[12.5px] text-app-subtle whitespace-nowrap">
                        {d.target?.name} · #{d.number}
                      </div>
                    </td>
                    <td className={cx(table.td, 'max-w-[320px]')}>
                      <div className="flex items-center gap-2 text-app-muted">
                        <GitBranch className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">{d.branch}</span>
                        {shortSha(d) && <Mono className="text-app-subtle">{shortSha(d)}</Mono>}
                      </div>
                      {d.commitMessage && <div className="truncate text-[12.5px] text-app-subtle">{d.commitMessage}</div>}
                    </td>
                    <td className={cx(table.td, 'text-app-muted whitespace-nowrap')}>{triggerLabel(d)}</td>
                    <td className={cx(table.td, 'text-app-muted whitespace-nowrap')}>
                      <TimeAgo date={d.startedAt ?? d.queuedAt} />
                    </td>
                    <td className={cx(table.td, 'text-app-muted whitespace-nowrap tabular-nums')}>{duration(d) ?? '—'}</td>
                    <td className={cx(table.td, 'text-right whitespace-nowrap')}>
                      {canRetry && (d.status === 'FAILED' || d.status === 'CANCELLED') && (
                        <Button size="icon" tone="ghost" icon={Redo2} onClick={() => retryFromRow(d)} aria-label={`Retry deploy #${d.number}`} title="Retry" />
                      )}
                      {canRollback && d.status === 'SUCCESS' && d.commitSha && (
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
        {nextCursor && !loading && (
          <div className="px-5 py-3 border-t border-app-line flex justify-center">
            <Button size="sm" loading={loadingMore} onClick={() => load(nextCursor)}>
              Load older deploys
            </Button>
          </div>
        )}
      </Panel>

      <LogModal
        isOpen={Boolean(logFor)}
        onClose={() => setLogFor(null)}
        deploymentId={logFor?.id}
        serviceName={logFor?.target?.project?.name}
        serverName={logFor?.target?.name}
        status={logFor?.status}
        commitSha={logFor ? shortSha(logFor) : null}
        onRetry={handleRetry}
      />

      {rollbackFor && (
        <RollbackModal
          isOpen
          onClose={() => setRollbackFor(null)}
          deployment={rollbackFor}
          onRollbackSuccess={(started) => {
            const from = rollbackFor
            setRollbackFor(null)
            load()
            if (started?.id) setLogFor({ ...started, target: from.target })
          }}
        />
      )}
    </div>
  )
}
