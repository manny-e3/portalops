import { Server, Plus, Play, RotateCcw, Trash2, Pencil, ExternalLink, FolderOpen } from 'lucide-react'
import { Panel, Button, DeployStatus, EmptyState, Mono, Skeleton, TimeAgo, table, cx } from '../../components/app/ui'

// All state lives in the page and arrives as props.
export function ServersTab({
  canDeploy,
  canManage,
  canRollback,
  deploying,
  failedCount,
  handleDeploy,
  handleRemoveTarget,
  loading,
  navigate,
  onlineCount,
  projectDeployments,
  siteUrlFor,
  runningCount,
  servers,
  setEditingTarget,
  setIsAddTargetOpen,
  setRollbackDeployment,
}) {
  const summary = [
    onlineCount ? `${onlineCount} succeeded` : null,
    runningCount ? `${runningCount} deploying` : null,
    failedCount ? `${failedCount} failed` : null,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <Panel
      flush
      title="Targets"
      description={servers.length ? `Each target is a folder on one of your servers.${summary ? ` Last deploys: ${summary}.` : ''}` : undefined}
      actions={
        canManage && servers.length > 0 ? (
          <Button size="sm" tone="primary" icon={Plus} onClick={() => setIsAddTargetOpen(true)}>
            Add target
          </Button>
        ) : null
      }
    >
      {loading ? (
        <div className="p-5 space-y-3">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-12" />
          ))}
        </div>
      ) : servers.length === 0 ? (
        <EmptyState
          icon={Server}
          title="No targets yet"
          action={
            canManage ? (
              <div className="flex flex-wrap justify-center gap-2">
                <Button tone="primary" icon={Plus} onClick={() => setIsAddTargetOpen(true)}>
                  Add target
                </Button>
                <Button onClick={() => navigate('/servers')}>Manage servers</Button>
              </div>
            ) : null
          }
        >
          A target is a folder on one of your servers, with its branch and deploy commands. Add one to deploy this project.
        </EmptyState>
      ) : (
        <div className={table.wrap}>
          <table className={table.table}>
            <thead className={table.thead}>
              <tr>
                <th className={table.th}>Target</th>
                <th className={table.th}>Folder</th>
                <th className={table.th}>Deployed commit</th>
                <th className={table.th}>Last deploy</th>
                <th className={table.th}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className={table.tbody}>
              {servers.map((s) => {
                // Successful deploys of this target, newest first. Roll back goes to the newest
                // one with a different commit from the current release.
                const ok = projectDeployments.filter((d) => (d.targetId === s.id || d.target?.id === s.id) && d.status === 'SUCCESS' && d.commitSha)
                const live = ok[0] || null
                const prior = ok.find((d, i) => i > 0 && d.commitSha !== live?.commitSha) || null
                const site = siteUrlFor?.(s)
                return (
                  <tr key={s.id} className={table.tr}>
                    <td className={table.td}>
                      <div className="font-medium text-app-fg whitespace-nowrap">{s.name}</div>
                      <div className="text-[12.5px] text-app-subtle whitespace-nowrap">
                        <Mono>{s.host}</Mono>
                        {s.branch && (
                          <>
                            {' · '}
                            <Mono>{s.branch}</Mono>
                          </>
                        )}
                      </div>
                    </td>
                    <td className={cx(table.td, 'max-w-[260px]')}>
                      <div className="flex items-center gap-1.5 text-app-muted min-w-0" title={s.targetDir}>
                        <FolderOpen className="w-3.5 h-3.5 shrink-0 text-app-subtle" aria-hidden="true" />
                        <Mono className="truncate">{s.targetDir}</Mono>
                      </div>
                    </td>
                    <td className={cx(table.td, 'max-w-[280px]')}>
                      {live ? (
                        <div className="min-w-0">
                          <Mono className="text-app-fg">{live.commitSha.slice(0, 7)}</Mono>
                          {live.commitMessage && <div className="truncate text-[12.5px] text-app-subtle">{live.commitMessage}</div>}
                        </div>
                      ) : (
                        <span className="text-app-subtle">{s.status ? 'No successful deploy' : 'Not deployed yet'}</span>
                      )}
                    </td>
                    <td className={cx(table.td, 'whitespace-nowrap')}>
                      {s.status ? (
                        <div className="flex flex-col items-start gap-1">
                          <DeployStatus status={s.status} />
                          {s.lastDeployedAt && <TimeAgo date={s.lastDeployedAt} className="text-[12.5px] text-app-subtle" />}
                        </div>
                      ) : (
                        <span className="text-app-subtle">—</span>
                      )}
                    </td>
                    <td className={cx(table.td, 'text-right whitespace-nowrap')}>
                      <div className="inline-flex items-center gap-1">
                        {site && (
                          <Button size="icon" tone="ghost" icon={ExternalLink} href={site} target="_blank" rel="noopener noreferrer" aria-label={`Open ${s.name} site`} title={site} />
                        )}
                        {canRollback && prior && (
                          <Button
                            size="icon"
                            tone="ghost"
                            icon={RotateCcw}
                            disabled={deploying}
                            onClick={() => setRollbackDeployment(prior)}
                            aria-label={`Roll back ${s.name} to ${prior.commitSha?.slice(0, 7)}`}
                            title={`Roll back to ${prior.commitSha?.slice(0, 7)}`}
                          />
                        )}
                        {canManage && (
                          <>
                            <Button size="icon" tone="ghost" icon={Pencil} onClick={() => setEditingTarget(s)} aria-label={`Edit ${s.name}`} title="Edit target" />
                            <Button size="icon" tone="ghost" icon={Trash2} onClick={() => handleRemoveTarget(s.id)} aria-label={`Remove ${s.name}`} title="Remove target" />
                          </>
                        )}
                        {canDeploy && (
                          <Button size="sm" tone={s.status === 'FAILED' ? 'primary' : 'secondary'} icon={s.status === 'FAILED' ? RotateCcw : Play} disabled={deploying} onClick={() => handleDeploy(s.id)}>
                            {s.status === 'FAILED' ? 'Retry' : 'Deploy'}
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  )
}
