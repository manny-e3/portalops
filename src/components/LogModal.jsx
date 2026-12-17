import { useEffect, useMemo, useRef, useState } from 'react'
import { Copy, Check, Download, Search, RotateCcw, Sparkles, Square, Terminal } from 'lucide-react'
import { api } from '../services/api'
import { watchDeploy } from '../services/socket'
import { useAuth } from '../context/AuthContext'
import { can } from '../utils/permissions'
import { PipelineStepper } from './PipelineStepper'
import { DeploymentDiagnostics } from './DeploymentDiagnostics'
import { ClientReleaseNotesModal } from './ClientReleaseNotesModal'
import { Modal, Button, DeployStatus, Mono, Spinner, Tabs, inputClass, cx } from './app/ui'

// git writes progress to stderr; these lines are not errors.
const GIT_PROGRESS = ['From https://', 'From git@', '* branch', '* [new branch]', 'FETCH_HEAD', 'Cloning into', 'Receiving objects:', 'Resolving deltas:', 'HEAD is now at']
const ANSI = /\u001b\[[0-9;]*[a-zA-Z]/g

const isGitProgress = (entry) => entry.stream === 'STDERR' && GIT_PROGRESS.some((p) => entry.text.includes(p))
const formatLine = (l) => `[${l.at ? new Date(l.at).toLocaleTimeString() : '--:--:--'}] ${l.stream.padEnd(6)} ${l.text}`

/**
 * A deploy's log, live while it runs (socket with a polling fallback), with its steps, the failure
 * diagnosis, and retry or cancel where the user may.
 * Props kept for callers: isOpen, onClose, deploymentId, serviceName, serverName, status, commitSha, onRetry.
 */
export function LogModal({ isOpen, onClose, deploymentId, serviceName, serverName, status = 'QUEUED', commitSha = null, onRetry = null }) {
  const { role } = useAuth()
  const [lines, setLines] = useState([])
  const [deployment, setDeployment] = useState(null)
  const [liveStatus, setLiveStatus] = useState(String(status || 'QUEUED').toUpperCase())
  const [filter, setFilter] = useState('all') // all | errors
  const [query, setQuery] = useState('')
  const [copied, setCopied] = useState(false)
  const [retrying, setRetrying] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [actionError, setActionError] = useState(null)
  const [triaging, setTriaging] = useState(false)
  const [triageError, setTriageError] = useState(null)
  const [aiDiagnosis, setAiDiagnosis] = useState(null)
  const [showNotes, setShowNotes] = useState(false)
  const scroller = useRef(null)
  const stickToBottom = useRef(true)

  // Load the deploy and follow its log while the dialog is open.
  useEffect(() => {
    if (!isOpen || !deploymentId) return
    setLines([])
    setDeployment(null)
    setAiDiagnosis(null)
    setActionError(null)
    setTriageError(null)
    setLiveStatus(String(status || 'QUEUED').toUpperCase())
    stickToBottom.current = true

    let active = true
    api(`/deployments/${deploymentId}`)
      .then((d) => {
        if (!active || !d) return
        setDeployment(d)
        setLiveStatus(d.status)
        setAiDiagnosis(d.aiDiagnosis ?? null)
      })
      .catch(() => {})

    const stop = watchDeploy(deploymentId, {
      onLines: (fresh) => active && setLines((prev) => [...prev, ...fresh]),
      onFinished: (d) => {
        if (!active || !d) return
        setDeployment(d)
        setLiveStatus(d.status)
        if (d.aiDiagnosis) setAiDiagnosis(d.aiDiagnosis)
      },
    })
    return () => {
      active = false
      stop()
    }
    // status is only the starting value; the deploy itself is the source of truth after that
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, deploymentId])

  const entries = useMemo(
    () =>
      lines.map((l) => {
        const text = String(l.line ?? l.text ?? '').replace(ANSI, '')
        const entry = { seq: l.seq, at: l.at, stream: l.stream || 'STDOUT', text }
        if (isGitProgress(entry)) entry.stream = 'GIT'
        return entry
      }),
    [lines],
  )
  const errorCount = entries.filter((e) => e.stream === 'STDERR').length
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return entries.filter((e) => (filter === 'errors' ? e.stream === 'STDERR' : true) && (!q || e.text.toLowerCase().includes(q)))
  }, [entries, filter, query])

  // Follow new output unless the reader scrolled up.
  useEffect(() => {
    const el = scroller.current
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight
  }, [shown.length])

  if (!isOpen) return null

  const s = liveStatus
  const running = s === 'RUNNING' || s === 'QUEUED'
  const project = serviceName ?? deployment?.target?.project?.name ?? 'Deploy'
  const target = serverName ?? deployment?.target?.name
  const sha = deployment?.commitSha ?? commitSha
  const canCancel = running && can(role, 'deploy:cancel')
  const canRetry = onRetry && (s === 'FAILED' || s === 'CANCELLED') && can(role, 'deploy:create')

  const asText = () => entries.map(formatLine).join('\n')

  const handleCopy = () => {
    navigator.clipboard?.writeText(asText())
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  const handleDownload = () => {
    const url = URL.createObjectURL(new Blob([asText()], { type: 'text/plain;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `deploy-${deployment?.number ?? deploymentId}.log`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleCancel = async () => {
    setCancelling(true)
    setActionError(null)
    try {
      const res = await api(`/deployments/${deploymentId}/cancel`, { method: 'POST' })
      if (res?.status === 'CANCELLED') setLiveStatus('CANCELLED')
    } catch (err) {
      setActionError(err.message)
    } finally {
      setCancelling(false)
    }
  }

  const handleRetry = async () => {
    setRetrying(true)
    setActionError(null)
    try {
      await onRetry({ id: deploymentId, service: project, server: target, commitSha: sha })
    } catch (err) {
      setActionError(err.message)
    } finally {
      setRetrying(false)
    }
  }

  const handleTriage = async () => {
    setTriaging(true)
    setTriageError(null)
    try {
      const res = await api(`/deployments/${deploymentId}/triage`, { method: 'POST' })
      setAiDiagnosis(res?.diagnosis ?? res?.aiDiagnosis ?? null)
      if (!res?.diagnosis && !res?.aiDiagnosis) setTriageError('The AI returned no diagnosis for this log.')
    } catch (err) {
      setTriageError(err.code === 'PLAN_FEATURE_UNAVAILABLE' || err.status === 402 ? 'AI diagnosis is not part of your plan.' : err.message)
    } finally {
      setTriaging(false)
    }
  }

  return (
    <>
      <Modal
        open={isOpen}
        onClose={onClose}
        size="xl"
        title={
          <span className="flex flex-wrap items-center gap-2">
            {project}
            {target && <span className="font-normal text-app-muted">→ {target}</span>}
            <DeployStatus status={s} />
          </span>
        }
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {deployment?.number && <span>Deploy #{deployment.number}</span>}
            {deployment?.branch && <span>{deployment.branch}</span>}
            {sha && <Mono>{sha.slice(0, 7)}</Mono>}
            {deployment?.commitMessage && <span className="truncate max-w-[420px]">{deployment.commitMessage}</span>}
          </span>
        }
        footer={
          <>
            {actionError && <p className="mr-auto self-center text-[13px] text-app-err">{actionError}</p>}
            {s === 'SUCCESS' && (
              <Button icon={Sparkles} onClick={() => setShowNotes(true)}>
                Release notes
              </Button>
            )}
            {canCancel && (
              <Button tone="danger" icon={Square} loading={cancelling} onClick={handleCancel}>
                Cancel deploy
              </Button>
            )}
            {canRetry && (
              <Button tone="primary" icon={RotateCcw} loading={retrying} onClick={handleRetry}>
                Retry
              </Button>
            )}
            <Button onClick={onClose}>Close</Button>
          </>
        }
      >
        <div className="space-y-4">
          <PipelineStepper status={s} logs={entries.map((e) => ({ stream: e.stream, line: e.text }))} />

          {s === 'FAILED' && (
            <DeploymentDiagnostics
              aiDiagnosis={aiDiagnosis}
              logs={lines}
              exitCode={deployment?.exitCode ?? null}
              onTriggerTriage={handleTriage}
              isTriaging={triaging}
              triageError={triageError}
            />
          )}
          {s === 'FAILED' && deployment?.error && !aiDiagnosis && (
            <p className="text-[13px] text-app-muted">
              <span className="font-medium text-app-fg">Reported error: </span>
              {deployment.error}
            </p>
          )}

          <div className="flex flex-wrap items-end justify-between gap-3">
            <Tabs
              items={[
                { id: 'all', label: 'All output', count: entries.length },
                { id: 'errors', label: 'Errors', count: errorCount },
              ]}
              value={filter}
              onChange={setFilter}
              className="border-b-0"
            />
            <div className="flex items-center gap-1.5">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-app-subtle" aria-hidden="true" />
                <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search the log" aria-label="Search the log" className={cx(inputClass, 'h-8 pl-8 w-[200px] text-[13px]')} />
              </div>
              <Button size="sm" tone="ghost" icon={copied ? Check : Copy} onClick={handleCopy} disabled={!entries.length}>
                {copied ? 'Copied' : 'Copy'}
              </Button>
              <Button size="icon" tone="ghost" icon={Download} onClick={handleDownload} disabled={!entries.length} aria-label="Download the log" title="Download the log" />
            </div>
          </div>

          <div
            ref={scroller}
            onScroll={(e) => {
              const el = e.currentTarget
              stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40
            }}
            className="h-[46vh] min-h-[260px] overflow-y-auto rounded-lg border border-app-line bg-app-code p-3 font-mono text-[12.5px] leading-[1.65]"
            role="log"
            aria-live="off"
          >
            {shown.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center gap-2 text-center text-zinc-400">
                {running && !query ? <Spinner className="w-5 h-5" /> : <Terminal className="w-6 h-6 opacity-50" aria-hidden="true" />}
                <p className="text-[13px] font-sans">
                  {query || filter === 'errors' ? 'No lines match.' : running ? (s === 'QUEUED' ? 'Waiting for a worker to pick this deploy up…' : 'Waiting for output…') : 'This deploy has no log.'}
                </p>
              </div>
            ) : (
              shown.map((e, i) => (
                <div key={e.seq ?? i} className="flex gap-3 px-1 rounded hover:bg-white/5">
                  <span className="shrink-0 select-none text-zinc-500 tabular-nums">{e.at ? new Date(e.at).toLocaleTimeString() : ''}</span>
                  <span
                    className={cx(
                      'flex-1 whitespace-pre-wrap break-all',
                      e.stream === 'STDERR' ? 'text-red-300' : e.stream === 'SYSTEM' ? 'text-emerald-300 font-medium' : 'text-zinc-200',
                    )}
                  >
                    {e.text}
                  </span>
                </div>
              ))
            )}
            {running && shown.length > 0 && !query && (
              <div className="flex items-center gap-2 px-1 pt-1 text-zinc-500 font-sans text-[12px]">
                <Spinner className="w-3.5 h-3.5" /> Running
              </div>
            )}
          </div>
        </div>
      </Modal>

      <ClientReleaseNotesModal
        isOpen={showNotes}
        onClose={() => setShowNotes(false)}
        deploymentId={deploymentId}
        projectName={project}
        commitSha={sha}
        initialNotes={deployment?.clientNotes ?? null}
      />
    </>
  )
}
