import { useState, useEffect, useMemo } from 'react'
import { Rocket } from 'lucide-react'
import { api } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { checkFreezeStatus } from '../utils/freezeWindows'
import { Modal, Button, Alert, Field, Loading, Mono, inputClass, selectClass } from './app/ui'

const listOf = (res) => (Array.isArray(res) ? res : res?.items ?? [])

/**
 * Deploy a project from anywhere: pick the project, the targets, and optionally a branch.
 * Sends POST /projects/:id/deploy with { targetIds, branch?, emergencyBypass? }. The server
 * checks freeze windows and protected branches; the notice here is a heads-up.
 */
export function QuickDeployModal({ isOpen, onClose, projects: propProjects, onDeploySuccess }) {
  const [projects, setProjects] = useState(propProjects || [])
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [projectId, setProjectId] = useState('')
  const [targetIds, setTargetIds] = useState([])
  const [branch, setBranch] = useState('')
  const [bypassReason, setBypassReason] = useState('')

  const { role } = useAuth()
  const freezeCheck = checkFreezeStatus('production', role)
  const isLocked = freezeCheck.isBlocked && !freezeCheck.canBypass
  const needsReason = freezeCheck.isBlocked && freezeCheck.canBypass

  useEffect(() => {
    if (!isOpen) {
      setError(null)
      setBypassReason('')
      return
    }
    // The dashboard passes projects with their targets; otherwise fetch them.
    if (propProjects?.length) {
      setProjects(propProjects)
      return
    }
    setLoading(true)
    api('/projects', { query: { limit: 100 } })
      .then((res) => setProjects(listOf(res)))
      .catch((err) => setError(err.message || 'Projects could not be loaded.'))
      .finally(() => setLoading(false))
  }, [isOpen, propProjects])

  // Default to the first project, and all of its targets.
  useEffect(() => {
    if (!isOpen || !projects.length) return
    if (!projects.some((p) => p.id === projectId)) setProjectId(projects[0].id)
  }, [isOpen, projects, projectId])

  const project = useMemo(() => projects.find((p) => p.id === projectId), [projects, projectId])
  const targets = project?.targets || []

  useEffect(() => {
    setTargetIds(targets.map((t) => t.id))
    setBranch('')
  }, [projectId, targets.length])

  if (!isOpen) return null

  const toggleTarget = (id) => setTargetIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!projectId || targetIds.length === 0) return setError('Choose at least one target.')
    setSubmitting(true)
    setError(null)
    try {
      const res = await api(`/projects/${projectId}/deploy`, {
        method: 'POST',
        body: {
          targetIds,
          ...(branch.trim() ? { branch: branch.trim() } : {}),
          ...(needsReason && bypassReason.trim() ? { emergencyBypass: bypassReason.trim() } : {}),
        },
      })
      onDeploySuccess?.(res)
      onClose()
    } catch (err) {
      setError(err?.message || 'The deploy could not be started.')
    } finally {
      setSubmitting(false)
    }
  }

  const blocked = submitting || !project || targetIds.length === 0 || isLocked || (needsReason && !bypassReason.trim())

  return (
    <Modal
      open
      onClose={submitting ? undefined : onClose}
      title="Deploy"
      description="Runs each selected target's deploy steps on its server."
      footer={
        <>
          <Button onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="quick-deploy-form" tone="primary" icon={Rocket} loading={submitting} disabled={blocked}>
            {submitting ? 'Queueing…' : targetIds.length > 1 ? `Deploy ${targetIds.length} targets` : 'Deploy'}
          </Button>
        </>
      }
    >
      <form id="quick-deploy-form" onSubmit={handleSubmit} className="space-y-4">
        {freezeCheck.isBlocked && (
          <Alert tone={isLocked ? 'err' : 'warn'} title="A change freeze is on">
            {freezeCheck.freeze.reason} · until {new Date(freezeCheck.freeze.endsAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}.{' '}
            {isLocked ? 'Only roles allowed by the freeze can deploy now.' : 'You can deploy with a reason; it is recorded in the audit log.'}
          </Alert>
        )}
        {error && <Alert tone="err">{error}</Alert>}

        {loading ? (
          <Loading label="Loading projects…" />
        ) : projects.length === 0 ? (
          <p className="text-[14px] text-app-muted">There are no projects yet. Create one first.</p>
        ) : (
          <>
            <Field label="Project">
              {(id) => (
                <select id={id} value={projectId} onChange={(e) => setProjectId(e.target.value)} className={selectClass}>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              )}
            </Field>

            <fieldset>
              <legend className="mb-1.5 text-[13px] font-medium text-app-fg">Targets</legend>
              {targets.length === 0 ? (
                <p className="text-[13.5px] text-app-muted">This project has no targets yet. Add one on the project page.</p>
              ) : (
                <ul className="rounded-lg border border-app-line divide-y divide-app-line">
                  {targets.map((t) => (
                    <li key={t.id}>
                      <label className="flex items-center gap-3 px-3.5 py-2.5 cursor-pointer hover:bg-app-hover/60">
                        <input type="checkbox" checked={targetIds.includes(t.id)} onChange={() => toggleTarget(t.id)} className="w-4 h-4 accent-[var(--app-accent)]" />
                        <span className="min-w-0 flex-1">
                          <span className="block text-[14px] text-app-fg">{t.name}</span>
                          <span className="block text-[12.5px] text-app-subtle truncate">
                            {t.server?.name} · <Mono>{t.branch || project?.defaultBranch || 'main'}</Mono>
                          </span>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </fieldset>

            <Field label="Branch" optional hint="Leave empty to deploy each target's own branch.">
              {(id, describedBy) => (
                <input id={id} aria-describedby={describedBy} value={branch} onChange={(e) => setBranch(e.target.value)} placeholder={project?.defaultBranch || 'main'} spellCheck={false} className={`${inputClass} font-mono text-[13px]`} />
              )}
            </Field>

            {needsReason && (
              <Field label="Reason for deploying during the freeze">
                {(id) => <input id={id} value={bypassReason} onChange={(e) => setBypassReason(e.target.value)} placeholder="Hotfix for checkout outage" maxLength={500} className={inputClass} />}
              </Field>
            )}
          </>
        )}
      </form>
    </Modal>
  )
}
