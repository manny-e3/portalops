import { History, RotateCcw, FileText } from 'lucide-react'
import { Panel, Badge, Button, DeployStatus, EmptyState, Mono, TimeAgo, table, cx } from '../../components/app/ui'

export const deployDuration = (d) => {
  if (!d?.startedAt || !d?.finishedAt) return null
  const s = Math.max(0, Math.round((new Date(d.finishedAt) - new Date(d.startedAt)) / 1000))
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`
}

const triggerLabel = (d) => d.triggeredBy?.name || (d.trigger === 'WEBHOOK' ? 'Git push' : d.trigger === 'ROLLBACK' ? 'Rollback' : 'API')

// All state lives in the page and arrives as props.
export function DeploymentsTab({ activeDeploymentsByTarget, canRollback, projectDeployments, setActiveDeployment, setExitCode, setRollbackDeployment, setStreamStatus }) {
  const openLog = (d) => {
    setActiveDeployment({
      id: d.id,
      number: d.number,
      status: d.status,
      targetName: d.target?.name || null,
      commitSha: d.commitSha?.slice(0, 7) || null,
      trigger: triggerLabel(d),
      duration: deployDuration(d),
    })
    setStreamStatus(d.status)
    setExitCode(d.exitCode ?? (d.status === 'SUCCESS' ? 0 : d.status === 'FAILED' ? 1 : null))
    document.getElementById('deployment-console-view')?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <Panel flush title="Deploys" description={projectDeployments.length ? 'The 30 most recent deploys of this project.' : undefined}>
      {projectDeployments.length === 0 ? (
        <EmptyState icon={History} title="No deploys yet">
          Deploys you start, pushes and rollbacks show up here with their log.
        </EmptyState>
      ) : (
        <div className={table.wrap}>
          <table className={table.table}>
            <thead className={table.thead}>
              <tr>
                <th className={table.th}>Status</th>
                <th className={table.th}>Commit</th>
                <th className={table.th}>Target</th>
                <th className={table.th}>By</th>
                <th className={table.th}>When</th>
                <th className={table.th}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className={table.tbody}>
              {projectDeployments.map((d) => {
                const isCurrent = activeDeploymentsByTarget[d.targetId || d.target?.id] === d.id
                return (
                  <tr key={d.id} className={table.tr}>
                    <td className={table.td}>
                      <DeployStatus status={d.status} />
                    </td>
                    <td className={cx(table.td, 'max-w-[300px]')}>
                      <div className="flex items-center gap-2">
                        <Mono className="text-app-fg">{d.commitSha ? d.commitSha.slice(0, 7) : '—'}</Mono>
                        <span className="text-[12.5px] text-app-subtle">#{d.number}</span>
                        {isCurrent && <Badge tone="ok">Live</Badge>}
                      </div>
                      {d.commitMessage && <div className="truncate text-[12.5px] text-app-subtle">{d.commitMessage}</div>}
                    </td>
                    <td className={cx(table.td, 'whitespace-nowrap')}>{d.target?.name || '—'}</td>
                    <td className={cx(table.td, 'whitespace-nowrap text-app-muted')}>{triggerLabel(d)}</td>
                    <td className={cx(table.td, 'whitespace-nowrap text-app-muted')}>
                      <TimeAgo date={d.queuedAt} />
                      {deployDuration(d) && <span className="text-app-subtle"> · {deployDuration(d)}</span>}
                    </td>
                    <td className={cx(table.td, 'text-right whitespace-nowrap')}>
                      <div className="inline-flex items-center gap-1">
                        {canRollback && d.status === 'SUCCESS' && d.commitSha && !isCurrent && (
                          <Button
                            size="icon"
                            tone="ghost"
                            icon={RotateCcw}
                            onClick={() => setRollbackDeployment(d)}
                            aria-label={`Roll back to deploy #${d.number}`}
                            title={`Roll back to ${d.commitSha.slice(0, 7)}`}
                          />
                        )}
                        <Button size="sm" tone="ghost" icon={FileText} onClick={() => openLog(d)}>
                          Log
                        </Button>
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
