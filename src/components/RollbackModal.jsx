import { useState } from 'react'
import { RotateCcw, GitBranch } from 'lucide-react'
import { api } from '../services/api'
import { Modal, Button, Alert, Mono } from './app/ui'

export function RollbackModal({ isOpen, onClose, deployment, onRollbackSuccess }) {
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

  if (!isOpen || !deployment) return null

  const targetName = deployment.target?.name || deployment.server || deployment.targetName || 'this target'
  const projectName = deployment.target?.project?.name || deployment.project || deployment.projectName || 'Project'
  const sha = deployment.commitSha || deployment.requestedSha
  const commitSha = sha ? sha.slice(0, 7) : null
  const commitMsg = deployment.commitMessage || deployment.commitMsg || null
  const when = deployment.finishedAt || deployment.createdAt || deployment.queuedAt
  const deployNumber = deployment.number ? `#${deployment.number}` : `#${String(deployment.id).slice(0, 8)}`

  const handleRollback = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      const res = await api(`/deployments/${deployment.id}/rollback`, { method: 'POST' })
      onRollbackSuccess?.(res)
      onClose()
    } catch (err) {
      setError(err?.message || 'The rollback could not be queued. Check that no deploy is running on this target.')
    } finally {
      setSubmitting(false)
    }
  }

  const row = 'flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-4 py-2.5'

  return (
    <Modal
      open
      onClose={submitting ? undefined : onClose}
      title={`Roll back to deploy ${deployNumber}`}
      description="Starts a new deploy of an earlier commit."
      footer={
        <>
          <Button onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="rollback-form" tone="primary" icon={RotateCcw} loading={submitting}>
            {submitting ? 'Queueing…' : 'Roll back'}
          </Button>
        </>
      }
    >
      <form id="rollback-form" onSubmit={handleRollback} className="space-y-4">
        {error && <Alert tone="err">{error}</Alert>}
        <Alert tone="warn" title="What happens">
          A new deploy checks out {commitSha ? <Mono className="text-app-fg">{commitSha}</Mono> : 'that commit'} on <strong className="text-app-fg">{targetName}</strong> and
          runs the target's deploy steps again, including its pre- and post-deploy commands. Database migrations are not reversed.
        </Alert>
        <dl className="rounded-lg border border-app-line bg-app-raised px-4 divide-y divide-app-line text-[13.5px]">
          <div className={row}>
            <dt className="text-app-muted">Project · target</dt>
            <dd className="font-medium text-app-fg">
              {projectName} · {targetName}
            </dd>
          </div>
          <div className={row}>
            <dt className="text-app-muted">Commit</dt>
            <dd className="flex items-center gap-2 min-w-0">
              <GitBranch className="w-3.5 h-3.5 text-app-subtle shrink-0" aria-hidden="true" />
              {commitSha ? <Mono className="text-app-fg">{commitSha}</Mono> : <span className="text-app-subtle">Unknown</span>}
              {commitMsg && (
                <span className="truncate max-w-[220px] text-app-muted" title={commitMsg}>
                  {commitMsg}
                </span>
              )}
            </dd>
          </div>
          <div className={row}>
            <dt className="text-app-muted">Deployed</dt>
            <dd className="text-app-fg">{when ? new Date(when).toLocaleString() : 'Unknown'}</dd>
          </div>
        </dl>
      </form>
    </Modal>
  )
}
