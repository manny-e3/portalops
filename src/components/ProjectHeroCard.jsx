import { useState } from 'react'
import { FolderGit2, GitBranch, Globe, Rocket, RotateCcw, Check, Copy, ExternalLink, Terminal, Pencil } from 'lucide-react'
import { Badge, Button, DeployStatus, Mono, cx } from './app/ui'

const FRAMEWORK_LABEL = { react: 'Static site / SPA', laravel: 'Laravel / PHP', node: 'Node.js', custom: 'Other' }

/**
 * Project header: name, repository, branch, the public URL (if set) and the most recent deploy.
 * Everything shown comes from the project and its deploys; nothing is filled in when missing.
 */
export function ProjectHeroCard({
  project,
  projectId,
  servers = [],
  activeDeployment,
  deploying = false,
  onDeploy,
  onOpenRollback,
  onOpenEdit,
  onJumpToConsole,
  canDeploy = true,
  canManage = true,
  canRollback = true,
  currentFramework = 'react',
}) {
  const [copied, setCopied] = useState(null)

  const liveUrl = project?.url || ''
  const branchName = project?.defaultBranch || project?.branch || 'main'
  const repoUrl = project?.repoUrl || project?.repo || ''
  // Never show a token embedded in an HTTPS clone URL.
  const repoLabel = repoUrl.replace(/^https?:\/\//, '').replace(/^[^@/]+@/, '').replace(/\.git$/, '')
  const repoHref = /^https?:\/\//.test(repoUrl) ? `https://${repoLabel}` : null
  const sha = activeDeployment?.commitSha && activeDeployment.commitSha !== 'HEAD' ? activeDeployment.commitSha : null

  const copy = (key, text) => {
    navigator.clipboard?.writeText(text)
    setCopied(key)
    setTimeout(() => setCopied(null), 1500)
  }

  return (
    <section className="rounded-xl border border-app-line bg-app-surface">
      <div className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-start justify-between gap-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[22px] sm:text-[24px] font-semibold tracking-[-0.02em] text-app-fg">{project?.name || (projectId ? projectId.slice(0, 16) : 'Project')}</h1>
            <Badge>{FRAMEWORK_LABEL[currentFramework] ?? 'Other'}</Badge>
            {project?.autoDeploy && <Badge tone="accent">Deploys on push</Badge>}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-app-muted">
            {repoUrl ? (
              repoHref ? (
                <a href={repoHref} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 min-w-0 hover:text-app-fg">
                  <FolderGit2 className="w-4 h-4 text-app-subtle shrink-0" aria-hidden="true" />
                  <span className="truncate max-w-[320px]">{repoLabel}</span>
                  <ExternalLink className="w-3 h-3 opacity-60" aria-hidden="true" />
                </a>
              ) : (
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <FolderGit2 className="w-4 h-4 text-app-subtle shrink-0" aria-hidden="true" />
                  <Mono className="truncate max-w-[320px]">{repoLabel}</Mono>
                </span>
              )
            ) : (
              <span className="text-app-subtle">No repository set</span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <GitBranch className="w-4 h-4 text-app-subtle" aria-hidden="true" />
              <Mono>{branchName}</Mono>
            </span>
            <span>
              {servers.length} {servers.length === 1 ? 'target' : 'targets'}
            </span>
            {liveUrl && (
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <Globe className="w-4 h-4 text-app-subtle shrink-0" aria-hidden="true" />
                <a href={liveUrl} target="_blank" rel="noopener noreferrer" className="truncate max-w-[260px] hover:text-app-fg hover:underline">
                  {liveUrl.replace(/^https?:\/\//, '')}
                </a>
                <button type="button" onClick={() => copy('url', liveUrl)} className="p-1 rounded text-app-subtle hover:text-app-fg cursor-pointer" aria-label="Copy URL">
                  {copied === 'url' ? <Check className="w-3.5 h-3.5 text-app-ok" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {canManage && (
            <Button icon={Pencil} onClick={onOpenEdit}>
              Edit
            </Button>
          )}
          {canRollback && onOpenRollback && (
            <Button icon={RotateCcw} onClick={onOpenRollback} title="Redeploy the previous successful commit">
              Roll back
            </Button>
          )}
          {canDeploy && (
            <Button tone="primary" icon={Rocket} loading={deploying} disabled={deploying || servers.length === 0} onClick={() => onDeploy(null)} title={servers.length === 0 ? 'Add a target first' : undefined}>
              {deploying ? 'Deploying…' : servers.length > 1 ? 'Deploy all targets' : 'Deploy'}
            </Button>
          )}
        </div>
      </div>

      <div className="px-5 sm:px-6 py-3.5 border-t border-app-line flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-app-muted">
        <span className="text-app-subtle">Latest deploy</span>
        {activeDeployment ? (
          <>
            <DeployStatus status={activeDeployment.status} />
            <span className="text-app-fg">
              {activeDeployment.number ? `#${activeDeployment.number}` : ''} {activeDeployment.targetName ? `to ${activeDeployment.targetName}` : ''}
            </span>
            {sha && (
              <button type="button" onClick={() => copy('sha', sha)} className="inline-flex items-center gap-1 cursor-pointer hover:text-app-fg" title="Copy commit">
                <Mono>{sha.slice(0, 7)}</Mono>
                {copied === 'sha' ? <Check className="w-3 h-3 text-app-ok" /> : <Copy className="w-3 h-3 text-app-subtle" />}
              </button>
            )}
            {activeDeployment.trigger && <span>by {activeDeployment.trigger}</span>}
            {activeDeployment.duration && activeDeployment.duration !== 'Completed' && <span>{activeDeployment.duration}</span>}
            {onJumpToConsole && (
              <button type="button" onClick={onJumpToConsole} className={cx('inline-flex items-center gap-1 cursor-pointer text-app-accent-text hover:underline', 'ml-auto')}>
                <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
                Open log
              </button>
            )}
          </>
        ) : (
          <span>None yet</span>
        )}
      </div>
    </section>
  )
}
