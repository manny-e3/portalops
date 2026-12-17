import { useState, useEffect } from 'react'
import { Rocket, Copy, Check, ChevronDown, ChevronRight, ArrowRight } from 'lucide-react'
import { api } from '../services/api'
import { Modal, Button, Alert, Badge, Loading, Mono, cx } from './app/ui'

const FILE_TONE = { added: 'ok', removed: 'err', modified: 'info', renamed: 'warn' }

/**
 * Shown before a deploy: the commits (and files) between what the target runs and what will be
 * deployed, from GET /projects/:id/compare (GitHub repositories). When comparison is not possible
 * the deploy can still go ahead; nothing here is made up.
 */
export function CommitDiffModal({ isOpen, onClose, onConfirmDeploy, projectId, projectName = 'Project', targetName = 'Target', targetId, baseSha, targetRef = 'main' }) {
  const [loading, setLoading] = useState(true)
  const [diff, setDiff] = useState(null)
  const [unavailable, setUnavailable] = useState(null)
  const [copied, setCopied] = useState(null)
  const [showFiles, setShowFiles] = useState(false)
  const [ackBreaking, setAckBreaking] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    let alive = true
    setLoading(true)
    setDiff(null)
    setUnavailable(null)
    setAckBreaking(false)
    api(`/projects/${projectId}/compare`, { query: { baseSha: baseSha || undefined, headRef: targetRef || 'main', targetId: targetId || undefined } })
      .then((res) => alive && (Array.isArray(res?.commits) ? setDiff(res) : setUnavailable('The server returned no comparison.')))
      .catch((err) => alive && setUnavailable(err.message || 'Commits could not be compared.'))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [isOpen, projectId, baseSha, targetRef, targetId])

  if (!isOpen) return null

  const commits = diff?.commits ?? []
  const hasBreaking = Boolean(diff?.hasBreakingChanges || commits.some((c) => c.isBreaking))
  const upToDate = diff && !diff.initial && commits.length === 0
  const canDeploy = !loading && (!hasBreaking || ackBreaking)

  const copy = (sha) => {
    navigator.clipboard?.writeText(sha)
    setCopied(sha)
    setTimeout(() => setCopied(null), 1500)
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={`Deploy ${projectName}`}
      description={
        <span className="inline-flex items-center gap-1.5">
          {targetName}
          <span className="text-app-subtle">·</span>
          <Mono>{diff?.baseSha ? diff.baseSha.slice(0, 7) : 'current'}</Mono>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          <Mono>{targetRef}</Mono>
        </span>
      }
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button tone="primary" icon={Rocket} disabled={!canDeploy} onClick={onConfirmDeploy}>
            Deploy
          </Button>
        </>
      }
    >
      {loading ? (
        <Loading label="Comparing commits…" />
      ) : unavailable ? (
        <Alert tone="info" title="No commit comparison">
          {unavailable} You can still deploy; the log will show which commit was fetched.
        </Alert>
      ) : (
        <div className="space-y-4">
          {diff.initial ? (
            <Alert tone="info">This target has no successful deploy yet, so these are the latest commits on {targetRef}.</Alert>
          ) : upToDate ? (
            <Alert tone="ok">The target already runs the latest commit on {targetRef}. Deploying again re-runs its deploy steps.</Alert>
          ) : (
            <div className="flex flex-wrap gap-2 text-[13px]">
              <Badge>
                {diff.aheadBy ?? commits.length} {commits.length === 1 ? 'commit' : 'commits'}
              </Badge>
              {!diff.initial && <Badge>{diff.filesChanged ?? diff.files?.length ?? 0} files</Badge>}
              {diff.insertions > 0 && <Badge tone="ok">+{diff.insertions}</Badge>}
              {diff.deletions > 0 && <Badge tone="err">−{diff.deletions}</Badge>}
              {diff.behindBy > 0 && <Badge tone="warn">{diff.behindBy} behind</Badge>}
            </div>
          )}

          {hasBreaking && (
            <Alert tone="warn" title="Breaking change in these commits">
              <label className="mt-1 flex items-center gap-2 cursor-pointer text-app-fg">
                <input type="checkbox" checked={ackBreaking} onChange={(e) => setAckBreaking(e.target.checked)} className="w-4 h-4 accent-[var(--app-accent)]" />
                I've checked it and want to deploy
              </label>
            </Alert>
          )}

          {commits.length > 0 && (
            <ul className="rounded-lg border border-app-line divide-y divide-app-line max-h-[320px] overflow-y-auto">
              {commits.map((c) => (
                <li key={c.sha} className="px-4 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 text-[14px] text-app-fg break-words">{c.message?.split('\n')[0] || 'No message'}</p>
                    <button type="button" onClick={() => copy(c.sha)} className="shrink-0 inline-flex items-center gap-1 text-app-muted hover:text-app-fg cursor-pointer" title="Copy commit">
                      <Mono>{c.shortSha || c.sha?.slice(0, 7)}</Mono>
                      {copied === c.sha ? <Check className="w-3 h-3 text-app-ok" /> : <Copy className="w-3 h-3" />}
                    </button>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[12.5px] text-app-subtle">
                    {c.isBreaking && <Badge tone="warn">Breaking</Badge>}
                    <span>{c.author?.name || c.author || 'Unknown author'}</span>
                    {c.timestamp && <span>{new Date(c.timestamp).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</span>}
                  </div>
                </li>
              ))}
            </ul>
          )}
          {diff.truncated && <p className="text-[12.5px] text-app-subtle">Showing the first {commits.length} commits.</p>}

          {diff.files?.length > 0 && (
            <div>
              <button type="button" onClick={() => setShowFiles((v) => !v)} className="inline-flex items-center gap-1.5 text-[13px] font-medium text-app-accent-text cursor-pointer" aria-expanded={showFiles}>
                {showFiles ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                {diff.files.length} changed files
              </button>
              {showFiles && (
                <ul className="mt-2 rounded-lg border border-app-line divide-y divide-app-line max-h-[240px] overflow-y-auto">
                  {diff.files.map((f) => (
                    <li key={f.path} className="px-4 py-2 flex items-center justify-between gap-3 text-[13px]">
                      <Mono className={cx('truncate', 'text-app-fg')}>{f.path}</Mono>
                      <span className="shrink-0 flex items-center gap-2">
                        <Badge tone={FILE_TONE[f.status] ?? 'neutral'}>{f.status}</Badge>
                        <span className="text-app-ok tabular-nums">+{f.additions}</span>
                        <span className="text-app-err tabular-nums">−{f.deletions}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </Modal>
  )
}
