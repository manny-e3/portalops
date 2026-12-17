import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Search, Plus, GitBranch, Server, FolderGit2, Pencil, Trash2, RefreshCw } from 'lucide-react'
import { api } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { can } from '../utils/permissions'
import { EditProjectModal } from '../components/EditProjectModal'
import { DeleteProjectModal } from '../components/DeleteProjectModal'
import { PageHeader, Button, EmptyState, Alert, Skeleton, DeployStatus, Badge, Mono, TimeAgo, Tabs, inputClass, cx } from '../components/app/ui'

// Never show a token embedded in an HTTPS clone URL.
export const repoLabel = (url = '') => url.replace(/^https?:\/\//, '').replace(/^[^@/]+@/, '').replace(/^git@/, '').replace(/\.git$/, '')

/** The newest deploy across a project's targets (each target carries its own last deploy). */
function lastDeployOf(project) {
  return (project.targets || [])
    .map((t) => (t.lastDeploy ? { ...t.lastDeploy, targetName: t.name } : null))
    .filter(Boolean)
    .sort((a, b) => new Date(b.queuedAt) - new Date(a.queuedAt))[0] || null
}

export function ProjectsView() {
  const { role } = useAuth()
  const canManage = can(role, 'projects:manage')

  const [searchQuery, setSearchQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [editingProject, setEditingProject] = useState(null)
  const [deletingProject, setDeletingProject] = useState(null)

  const fetchProjects = async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await api('/projects', { query: { limit: 100 } })
      setProjects((Array.isArray(data) ? data : data?.items || []).filter(Boolean))
    } catch (err) {
      setError(err.message || 'Projects could not be loaded.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchProjects()
  }, [])

  const rows = useMemo(() => projects.map((p) => ({ ...p, last: lastDeployOf(p) })), [projects])
  const counts = {
    all: rows.length,
    failed: rows.filter((p) => p.last?.status === 'FAILED').length,
    never: rows.filter((p) => !p.last).length,
  }
  const q = searchQuery.trim().toLowerCase()
  const visible = rows.filter((p) => {
    if (filter === 'failed' && p.last?.status !== 'FAILED') return false
    if (filter === 'never' && p.last) return false
    if (!q) return true
    return [p.name, repoLabel(p.repoUrl), p.defaultBranch].some((v) => v?.toLowerCase().includes(q))
  })

  return (
    <div>
      <PageHeader
        title="Projects"
        description="Each project is a Git repository with one or more targets: folders on your servers that it deploys to."
        actions={
          canManage && (
            <Button tone="primary" icon={Plus} to="/projects/new">
              New project
            </Button>
          )
        }
      />

      {error && (
        <Alert tone="err" className="mb-4" action={<Button size="sm" icon={RefreshCw} onClick={fetchProjects}>Retry</Button>}>
          {error}
        </Alert>
      )}

      {(loading || rows.length > 0) && (
        <div className="mb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <Tabs
            value={filter}
            onChange={setFilter}
            className="border-b-0"
            items={[
              { id: 'all', label: 'All', count: counts.all },
              { id: 'failed', label: 'Last deploy failed', count: counts.failed },
              { id: 'never', label: 'Never deployed', count: counts.never },
            ]}
          />
          <div className="relative w-full sm:w-[280px]">
            <Search className="w-4 h-4 text-app-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input type="search" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search projects" aria-label="Search projects" className={cx(inputClass, 'pl-9')} />
          </div>
        </div>
      )}

      {loading ? (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-[168px] rounded-xl" />
          ))}
        </div>
      ) : rows.length === 0 && !error ? (
        <div className="rounded-xl border border-app-line bg-app-surface">
          <EmptyState
            icon={FolderGit2}
            title="No projects yet"
            action={
              canManage ? (
                <Button tone="primary" icon={Plus} to="/projects/new">
                  New project
                </Button>
              ) : null
            }
          >
            Connect a GitHub, GitLab or other Git repository over HTTPS or SSH, then add a target folder on one of your servers.
          </EmptyState>
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-xl border border-app-line bg-app-surface">
          <EmptyState icon={Search} title="Nothing matches" action={<Button onClick={() => { setSearchQuery(''); setFilter('all') }}>Clear filters</Button>}>
            No project matches this search or filter.
          </EmptyState>
        </div>
      ) : (
        <ul className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {visible.map((p) => (
            <li key={p.id} className="group relative rounded-xl border border-app-line bg-app-surface p-5 flex flex-col hover:border-app-line-strong transition-colors">
              <div className="flex items-start justify-between gap-3">
                <h2 className="min-w-0 text-[15px] font-semibold text-app-fg">
                  <Link to={`/projects/${p.id}`} className="truncate block after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none">
                    {p.name}
                  </Link>
                </h2>
                {canManage && (
                  <div className="relative z-10 flex gap-0.5 -mr-2 -mt-1.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity">
                    <Button size="icon" tone="ghost" icon={Pencil} onClick={() => setEditingProject(p)} aria-label={`Edit ${p.name}`} title="Edit" />
                    <Button size="icon" tone="ghost" icon={Trash2} onClick={() => setDeletingProject(p)} aria-label={`Delete ${p.name}`} title="Delete" />
                  </div>
                )}
              </div>
              <div className="mt-1.5 flex items-center gap-1.5 text-[13px] text-app-muted min-w-0">
                <FolderGit2 className="w-3.5 h-3.5 text-app-subtle shrink-0" aria-hidden="true" />
                <span className="truncate">{repoLabel(p.repoUrl) || 'No repository'}</span>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <Badge icon={GitBranch}>
                  <Mono className="text-[12px]">{p.defaultBranch || 'main'}</Mono>
                </Badge>
                <Badge icon={Server}>
                  {p.targets?.length ?? 0} {p.targets?.length === 1 ? 'target' : 'targets'}
                </Badge>
                {p.autoDeploy && <Badge tone="accent">Deploys on push</Badge>}
              </div>
              <div className="mt-auto pt-4">
                <div className="pt-3 border-t border-app-line flex items-center justify-between gap-2 text-[12.5px] text-app-muted">
                  {p.last ? (
                    <>
                      <DeployStatus status={p.last.status} />
                      <span className="truncate">
                        {p.last.targetName} · <TimeAgo date={p.last.finishedAt || p.last.queuedAt} />
                      </span>
                    </>
                  ) : (
                    <span className="text-app-subtle">{p.targets?.length ? 'Never deployed' : 'No targets yet'}</span>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {editingProject && (
        <EditProjectModal
          isOpen
          onClose={() => setEditingProject(null)}
          project={editingProject}
          onProjectUpdated={(updated) => {
            setProjects((prev) => prev.map((item) => (item.id === updated.id ? { ...item, name: updated.name, repoUrl: updated.repoUrl, defaultBranch: updated.defaultBranch } : item)))
            setEditingProject(null)
          }}
        />
      )}
      {deletingProject && (
        <DeleteProjectModal
          isOpen
          onClose={() => setDeletingProject(null)}
          project={deletingProject}
          onProjectDeleted={(id) => {
            setProjects((prev) => prev.filter((item) => item.id !== id))
            setDeletingProject(null)
          }}
        />
      )}
    </div>
  )
}
