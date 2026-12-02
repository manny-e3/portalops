import { useState, useEffect } from 'react'
import {
  X,
  Play,
  GitBranch,
  Lock,
  Terminal,
  Server
} from 'lucide-react'
import { Button } from './Button'
import { Input } from './Input'
import { api } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { checkFreezeStatus } from '../utils/freezeWindows'
import { GuardrailsPreflightModal } from './GuardrailsPreflightModal'
import { evaluateGuardrails, getGuardrailPolicies } from '../utils/policyGuardrails'

export function DeployModal({
  isOpen,
  onClose,
  onDeploy,
  currentEnv = 'production',
  projects = []
}) {
  const { role } = useAuth()
  const [projectList, setProjectList] = useState(projects)
  const [selectedProjectId, setSelectedProjectId] = useState('')
  const [selectedTargetId, setSelectedTargetId] = useState('')
  const [environment, setEnvironment] = useState(currentEnv)
  const [branch, setBranch] = useState('main')
  const [emergencyBypassNote, setEmergencyBypassNote] = useState('')
  const [preflightEvaluation, setPreflightEvaluation] = useState(null)
  const [isPreflightOpen, setIsPreflightOpen] = useState(false)

  // Load real projects if not passed in
  useEffect(() => {
    if (!isOpen) return

    if (projects && projects.length > 0) {
      setProjectList(projects)
      if (!selectedProjectId) {
        setSelectedProjectId(projects[0].id)
        setBranch(projects[0].defaultBranch || 'main')
      }
      return
    }

    const fetchProjects = async () => {
      try {
        const res = await api('/projects')
        const items = Array.isArray(res) ? res : res?.items || []
        setProjectList(items)
        if (items.length > 0) {
          setSelectedProjectId(items[0].id)
          setBranch(items[0].defaultBranch || 'main')
        }
      } catch (err) {
        console.error('Failed to load projects for deploy modal:', err)
      }
    }
    fetchProjects()
  }, [isOpen, projects, selectedProjectId])

  const selectedProj = projectList.find((p) => p.id === selectedProjectId)
  const projectTargets = selectedProj?.targets || []

  const handleProjectSelect = (projId) => {
    setSelectedProjectId(projId)
    setSelectedTargetId('')
    const selected = projectList.find((p) => p.id === projId)
    if (selected) {
      setBranch(selected.defaultBranch || selected.branch || 'main')
    }
  }

  if (!isOpen) return null

  // Check if target environment is currently frozen
  const freezeCheck = checkFreezeStatus(environment, role)
  const isLocked = freezeCheck.isBlocked && !freezeCheck.canBypass
  const requiresBypassNote = freezeCheck.isBlocked && freezeCheck.canBypass

  const executeDispatch = (overrideData = {}) => {
    onDeploy({
      projectId: selectedProjectId,
      targetIds: selectedTargetId ? [selectedTargetId] : undefined,
      service: selectedProj?.name || 'Service',
      environment,
      branch: branch.trim() || selectedProj?.defaultBranch || 'main',
      emergencyBypass: overrideData.emergencyBypass
        ? overrideData.bypassReason
        : requiresBypassNote
        ? emergencyBypassNote.trim()
        : undefined
    })
    onClose()
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (isLocked || !selectedProjectId) return

    // Evaluate policy guardrails before dispatching
    try {
      const policies = await getGuardrailPolicies()
      const evalResult = evaluateGuardrails({
        project: selectedProj,
        environment,
        commitSha: 'HEAD',
        author: role,
        role,
        isCanary: false,
        policies
      })

      if (evalResult.hasBlockingViolation && !emergencyBypassNote.trim()) {
        setPreflightEvaluation(evalResult)
        setIsPreflightOpen(true)
        return
      }
    } catch (err) {
      console.error('Pre-flight evaluation error:', err)
    }

    executeDispatch()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#17202A]/50 backdrop-blur-xs select-none">
      <div
        className="w-full max-w-[540px] bg-[#FFFFFF] border border-[#CDD4D0] rounded-[8px] overflow-hidden shadow-[0_4px_12px_rgba(23,32,42,0.08)] animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[90vh]"
        role="dialog"
      >
        {/* Header */}
        <div className="h-[48px] px-4 bg-[#FFFFFF] border-b border-[#E2E7E4] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 rounded-[4px] bg-[#005459] text-white flex items-center justify-center">
              <Play className="w-3 h-3 fill-current" />
            </div>
            <h3 className="text-[14px] font-semibold text-[#17202A] tracking-tight">
              Dispatch Service Deployment
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-6 h-6 rounded-[4px] text-[#5E6B76] hover:text-[#17202A] hover:bg-[#EDF0EE] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-4 space-y-4 overflow-y-auto">
          {/* Target Environment */}
          <div>
            <label className="block text-[11px] font-mono uppercase font-semibold text-[#5E6B76] mb-1.5">
              TARGET ENVIRONMENT
            </label>
            <div className="grid grid-cols-4 gap-1.5 p-1 bg-[#F4F6F5] rounded-[6px] border border-[#CDD4D0]">
              {['production', 'staging', 'qa', 'preview'].map((env) => (
                <button
                  key={env}
                  type="button"
                  onClick={() => setEnvironment(env)}
                  className={`h-[28px] rounded-[4px] text-[12px] font-medium uppercase font-mono transition-colors cursor-pointer ${
                    environment === env
                      ? env === 'production'
                        ? 'bg-[#C2412D] text-white font-semibold shadow-xs'
                        : 'bg-[#005459] text-white font-semibold shadow-xs'
                      : 'text-[#5E6B76] hover:text-[#17202A]'
                  }`}
                >
                  {env}
                </button>
              ))}
            </div>

            {/* Active Freeze Window Alert */}
            {freezeCheck.isBlocked && (
              <div className="mt-2 p-2.5 rounded-[6px] bg-[#FAEBE9] border border-[#F1B5AC] text-[12px] text-[#C2412D] space-y-1">
                <div className="flex items-center gap-2 font-bold">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>Deployment Freeze Active on {environment.toUpperCase()}</span>
                </div>
                <p className="text-[11px] leading-relaxed">
                  Reason: <strong>{freezeCheck.freeze.reason}</strong> (Ends: {new Date(freezeCheck.freeze.endsAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})
                </p>
                {freezeCheck.canBypass ? (
                  <div className="pt-2 border-t border-[#F1B5AC]/60">
                    <span className="text-[11px] font-semibold text-[#902415] block mb-1">
                      Admin Emergency Bypass Justification:
                    </span>
                    <input
                      type="text"
                      value={emergencyBypassNote}
                      onChange={(e) => setEmergencyBypassNote(e.target.value)}
                      placeholder="Enter operational incident / override justification..."
                      className="w-full h-[28px] px-2 bg-white border border-[#F1B5AC] rounded text-[11px] text-[#101d26] outline-none"
                      required
                    />
                  </div>
                ) : (
                  <p className="text-[11px] font-semibold text-[#902415]">
                    Deployments are restricted to ADMIN emergency overrides during this window.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Real Service / Project Selector */}
          <div>
            <label className="block text-[11px] font-mono uppercase font-semibold text-[#5E6B76] mb-1.5">
              SERVICE DEFINITION
            </label>
            <select
              value={selectedProjectId}
              onChange={(e) => handleProjectSelect(e.target.value)}
              className="h-[34px] w-full bg-[#FFFFFF] border border-[#CDD4D0] rounded-[6px] px-3 text-[13px] text-[#17202A] focus:outline-none focus:border-[#005459] focus:ring-2 focus:ring-[#005459]/15 cursor-pointer font-medium"
            >
              {projectList.length > 0 ? (
                projectList.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} {p.repoUrl ? `(${p.repoUrl.split('/').pop()?.replace(/\.git$/, '')})` : ''}
                  </option>
                ))
              ) : (
                <option value="">No registered services found</option>
              )}
            </select>
          </div>

          {/* Git Branch & Target Server */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-mono uppercase font-semibold text-[#5E6B76] mb-1.5">
                GIT BRANCH
              </label>
              <Input
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                placeholder="main"
                icon={<GitBranch className="w-3.5 h-3.5" />}
              />
            </div>

            <div>
              <label className="block text-[11px] font-mono uppercase font-semibold text-[#5E6B76] mb-1.5">
                TARGET SERVER
              </label>
              <div className="relative">
                <select
                  value={selectedTargetId}
                  onChange={(e) => setSelectedTargetId(e.target.value)}
                  className="h-[34px] w-full bg-[#FFFFFF] border border-[#CDD4D0] rounded-[6px] px-3 text-[13px] text-[#17202A] focus:outline-none focus:border-[#005459] focus:ring-2 focus:ring-[#005459]/15 cursor-pointer font-medium"
                >
                  <option value="">All Project Targets ({projectTargets.length})</option>
                  {projectTargets.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Execution Pipeline Info */}
          <div className="p-3 rounded-[6px] bg-[#F4F6F5] border border-[#CDD4D0] flex items-start gap-2.5 text-[11px] text-[#565f6b]">
            <Terminal className="w-4 h-4 text-[#005459] shrink-0 mt-0.5" />
            <div className="leading-relaxed">
              <span className="font-semibold text-[#101d26] block">Git-over-SSH Worker Pipeline</span>
              Dispatches to the BullMQ worker: fetches <span className="font-mono text-[#101d26]">{branch || 'main'}</span>, injects encrypted target <span className="font-mono text-[#101d26]">.env</span> variables, and runs configured <span className="font-mono text-[#101d26]">preDeploy</span> and <span className="font-mono text-[#101d26]">postDeploy</span> hooks.
            </div>
          </div>

          {/* Modal Actions */}
          <div className="pt-3 border-t border-[#E2E7E4] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
            <span className="text-[11px] text-[#565f6b] text-center sm:text-left flex items-center gap-1.5 justify-center sm:justify-start">
              <Server className="w-3.5 h-3.5 text-[#5E6B76]" />
              {isLocked ? (
                <span className="text-[#C2412D] font-medium">Locked by change freeze</span>
              ) : (
                'Queued with per-target lock'
              )}
            </span>

            <div className="flex items-center gap-2">
              <Button variant="secondary" size="compact" onClick={onClose} className="flex-1 sm:flex-initial">
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="compact"
                disabled={isLocked || !selectedProjectId || (requiresBypassNote && !emergencyBypassNote.trim())}
                icon={<Play className="w-3 h-3 fill-current" />}
                className="flex-1 sm:flex-initial"
              >
                {requiresBypassNote ? 'Confirm Emergency Release' : 'Confirm & Dispatch'}
              </Button>
            </div>
          </div>
        </form>
      </div>

      {/* Pre-Flight Guardrails Evaluation Modal */}
      {isPreflightOpen && (
        <GuardrailsPreflightModal
          isOpen={isPreflightOpen}
          onClose={() => setIsPreflightOpen(false)}
          evaluation={preflightEvaluation}
          onProceed={(overrideData) => {
            setIsPreflightOpen(false)
            executeDispatch(overrideData)
          }}
          project={selectedProj}
          environment={environment}
          commitSha="HEAD"
        />
      )}
    </div>
  )
}
