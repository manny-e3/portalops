import { useState, useEffect, useRef, useMemo } from 'react'
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { api } from '../services/api'
import { watchDeploy } from '../services/socket'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { can } from '../utils/permissions'
import { AddTargetModal } from '../components/AddTargetModal'
import { EnvironmentManager } from '../components/EnvironmentManager'
import { EditProjectModal } from '../components/EditProjectModal'
import { DeleteProjectModal } from '../components/DeleteProjectModal'
import { EditTargetModal } from '../components/EditTargetModal'
import { RollbackModal } from '../components/RollbackModal'
import { CommitDiffModal } from '../components/CommitDiffModal'
import { GuardrailsPreflightModal } from '../components/GuardrailsPreflightModal'
import { ProjectHeroCard } from '../components/ProjectHeroCard'
import { checkFreezeStatus } from '../utils/freezeWindows'
import { evaluateGuardrails, getGuardrailPolicies } from '../utils/policyGuardrails'
import { ServersTab } from './project-detail/ServersTab'
import { DeploymentsTab, deployDuration } from './project-detail/DeploymentsTab'
import { ProjectSettingsTab } from './project-detail/ProjectSettingsTab'
import { LiveDeployConsole } from './project-detail/LiveDeployConsole'
import { Alert, Button, Tabs } from '../components/app/ui'

const triggerLabel = (d) => d?.triggeredBy?.name || (d?.trigger === 'WEBHOOK' ? 'Git push' : d?.trigger === 'ROLLBACK' ? 'Rollback' : d?.trigger ? 'API' : null)

export function ProjectDetailView() {
  const { projectId } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { role } = useAuth()
  const { showToast } = useToast()
  const canDeploy = can(role, 'deploy:create')
  const canManage = can(role, 'projects:manage')
  const canCancel = can(role, 'deploy:cancel')
  const canRollback = can(role, 'deploy:rollback')

  // Straight to Settings after creating a project with a deploy key, to add the public key.
  const [activeTab, setActiveTab] = useState(() => (location.state?.deployKeyAdded ? 'Settings' : 'Servers'))
  const [project, setProject] = useState(null)
  const [servers, setServers] = useState([])
  const [projectDeployments, setProjectDeployments] = useState([])
  const [activeStepperStage, setActiveStepperStage] = useState(null)

  // Map of targetId -> activeDeploymentId (the most recent successful deploy for that target)
  const activeDeploymentsByTarget = useMemo(() => {
    const map = {}
    projectDeployments.forEach((dep) => {
      const tid = dep.targetId || dep.target?.id
      if (tid && String(dep.status).toUpperCase() === 'SUCCESS' && dep.commitSha) {
        if (!map[tid]) {
          map[tid] = dep.id
        }
      }
    })
    return map
  }, [projectDeployments])

  // Derive project framework type based on explicit setting, stored preference, or repo/target inference
  const currentFramework = useMemo(() => {
    if (project?.framework) return project.framework
    const saved = localStorage.getItem(`project_framework_${projectId}`)
    if (saved) return saved
    if (location.state?.framework) return location.state.framework
    const str = `${project?.name || ''} ${project?.repoUrl || ''}`.toLowerCase()
    if (str.includes('laravel') || str.includes('kensite')) return 'laravel'
    if (str.includes('node') || str.includes('express')) return 'node'
    if (servers.some((s) => s.postDeploy?.includes('artisan') || s.framework === 'laravel')) return 'laravel'
    if (servers.some((s) => s.postDeploy?.includes('pm2') || s.framework === 'node')) return 'node'
    return 'react'
  }, [project, projectId, location.state, servers])


  const [copiedLog, setCopiedLog] = useState(false)
  const [deploying, setDeploying] = useState(false)
  const [deployError, setDeployError] = useState(null)
  const [streamStatus, setStreamStatus] = useState('IDLE') // IDLE | SUCCESS | RUNNING | FAILED
  const [exitCode, setExitCode] = useState(0)
  const [activeDeployment, setActiveDeployment] = useState(null)
  const [logs, setLogs] = useState([])
  const [isConsoleCollapsed, setIsConsoleCollapsed] = useState(false)
  const [isConsoleDismissed, setIsConsoleDismissed] = useState(false)
  const [logFilterMode, setLogFilterMode] = useState('clean') // 'clean' | 'all' | 'errors'
  const [logSearch, setLogSearch] = useState('')

  // Clean, filter, and sanitize log output to eliminate SSH server noise and false error alarms
  const cleanedLogs = useMemo(() => {
    const parsed = logs.map((l, idx) => {
      let raw = String(l.line || l.text || '')
      // Strip ANSI color and cursor codes (e.g. \u001b[0m, [0;35m, etc.)
      let clean = raw
        .replace(/\x1b\[[0-9;]*[a-zA-Z]/g, '')
        .replace(/\[\d*(?:;\d+)*m/g, '')
        .replace(/undefined$/, '')
        .trimEnd()

      let stream = l.stream || 'STDOUT'

      // Detect harmless git progress lines emitted on stderr
      const isGitProgress =
        stream === 'STDERR' &&
        (clean.startsWith('From ') ||
          clean.startsWith('* branch') ||
          clean.startsWith('* [new') ||
          clean.startsWith('remote:') ||
          clean.startsWith('Receiving objects') ||
          clean.startsWith('Resolving deltas') ||
          clean.startsWith('Cloning into') ||
          clean.startsWith('Updating ') ||
          clean.includes('FETCH_HEAD'))

      if (isGitProgress) {
        stream = 'GIT'
      }

      const lower = clean.toLowerCase()
      const isError =
        stream === 'STDERR' &&
        !isGitProgress &&
        (lower.includes('error') || lower.includes('fatal') || lower.includes('failed') || lower.includes('exception') || lower.includes('err!'))

      const isHostingerNoise =
        lower.includes('welcome back') ||
        lower.includes('the time now is') ||
        lower.includes('server load:') ||
        lower.includes('link to hpanel') ||
        lower.includes('hpanel.hostinger.com') ||
        lower.includes('last login:') ||
        /^[hH\s]{4,}$/.test(clean.trim()) ||
        clean.trim() === 'undefined'

      return {
        ...l,
        originalIndex: idx,
        clean,
        stream,
        isGitProgress,
        isError,
        isHostingerNoise,
        isEmpty: clean.trim().length === 0,
      }
    })

    return parsed.filter((item) => {
      if (logFilterMode === 'clean') {
        if (item.isEmpty) return false
        if (item.isHostingerNoise) return false
      }
      if (logFilterMode === 'errors') {
        if (!item.isError && item.stream !== 'STDERR') return false
      }
      if (logSearch.trim()) {
        return item.clean.toLowerCase().includes(logSearch.toLowerCase().trim())
      }
      return true
    })
  }, [logs, logFilterMode, logSearch])

  const trueErrorCount = useMemo(() => {
    return logs.filter((l) => {
      const text = String(l.line || l.text || '').toLowerCase()
      return l.stream === 'STDERR' && !text.startsWith('from ') && !text.startsWith('* branch') && (text.includes('error') || text.includes('fatal') || text.includes('failed'))
    }).length
  }, [logs])

  const [loading, setLoading] = useState(true)
  const [isAddTargetOpen, setIsAddTargetOpen] = useState(false)
  const [editingTarget, setEditingTarget] = useState(null)
  const [rollbackDeployment, setRollbackDeployment] = useState(null)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [diffModalTarget, setDiffModalTarget] = useState(null)
  const [preflightTarget, setPreflightTarget] = useState(null)
  const [preflightEvaluation, setPreflightEvaluation] = useState(null)

  // Settings tab form state
  const [settingName, setSettingName] = useState('')
  const [settingRepoUrl, setSettingRepoUrl] = useState('')
  const [settingBranch, setSettingBranch] = useState('main')
  const [settingUrl, setSettingUrl] = useState('')
  const [settingFramework, setSettingFramework] = useState('react')
  const [settingAutoDeploy, setSettingAutoDeploy] = useState(true)

  useEffect(() => {
    if (currentFramework) {
      setSettingFramework(currentFramework)
    }
  }, [currentFramework])

  const [isSavingSettings, setIsSavingSettings] = useState(false)
  const [settingsSuccess, setSettingsSuccess] = useState(null)
  const [settingsError, setSettingsError] = useState(null)
  const [isRegeneratingSecret, setIsRegeneratingSecret] = useState(false)
  const [webhookSecret, setWebhookSecret] = useState(null)
  const terminalBottomRef = useRef(null)

  // Fetch project details and deployments from API
  const refreshProject = async () => {
    try {
      if (!projectId) return
      const [projectData, deploymentsData] = await Promise.allSettled([
        api(`/projects/${projectId}`),
        api('/deployments', { query: { projectId, limit: 30 } })
      ])

      if (projectData.status === 'fulfilled' && projectData.value) {
        const data = projectData.value
        const localUrl = localStorage.getItem(`project_url_${projectId}`) || ''
        const effectiveUrl = data.url || localUrl || ''
        setProject({ ...data, url: effectiveUrl })
        setSettingName(data.name || '')
        setSettingRepoUrl(data.repoUrl || data.repo || '')
        setSettingBranch(data.defaultBranch || data.branch || 'main')
        setSettingUrl(effectiveUrl)
        setSettingAutoDeploy(data.autoDeploy ?? false)

        if (Array.isArray(data.targets) && data.targets.length > 0) {
          setServers(
            data.targets.filter(Boolean).map((t) => {
              return {
                id: t.id,
                name: t.name || t.server?.name || 'Target',
                host: t.server?.host || t.host || 'remote',
                ip: t.server?.host || t.ip || '—',
                targetDir: t.path || t.targetDir || '/var/www/app',
                path: t.path,
                branch: t.branch,
                preDeploy: t.preDeploy,
                postDeploy: t.postDeploy,
                serverId: t.serverId,
                healthCheckUrl: t.healthCheckUrl || null,
                // The API returns each target's most recent deploy as lastDeploy.
                status: t.lastDeploy?.status || null,
                lastDeployedAt: t.lastDeploy?.finishedAt || t.lastDeploy?.queuedAt || null,
              }
            })
          )
        } else {
          setServers([])
        }
      }

      if (deploymentsData.status === 'fulfilled' && deploymentsData.value) {
        const depItems = deploymentsData.value?.items || (Array.isArray(deploymentsData.value) ? deploymentsData.value : [])
        const filtered = depItems.filter(Boolean)
        setProjectDeployments(filtered)
        if (filtered.length > 0) {
          const latest = filtered[0]
          if (!activeDeployment?.id || activeDeployment.id === latest.id) {
            setActiveDeployment({
              id: latest.id,
              number: latest.number,
              status: latest.status,
              targetName: latest.target?.name || 'Target',
              commitSha: latest.commitSha?.slice(0, 7) || null,
              trigger: triggerLabel(latest),
              duration: deployDuration(latest)
            })
            setStreamStatus(latest.status)
            setExitCode(latest.exitCode ?? (latest.status === 'SUCCESS' ? 0 : latest.status === 'FAILED' ? 1 : null))
          }
        }
      }
    } catch (err) {
      console.error('Failed to refresh project:', err)
    }
  }

  useEffect(() => {
    let mounted = true
    const loadInitial = async () => {
      setLoading(true)
      await refreshProject()
      if (mounted) setLoading(false)
    }
    loadInitial()
    return () => {
      mounted = false
    }
  }, [projectId])

  // Fetch full log history whenever activeDeployment changes
  useEffect(() => {
    if (!activeDeployment?.id) return
    let cancelled = false
    const loadLogs = async () => {
      try {
        const res = await api(`/deployments/${activeDeployment.id}/logs`)
        if (!cancelled && res?.lines) {
          setLogs(
            res.lines.map((l) => ({
              seq: l.seq,
              stream: l.stream,
              line: l.line,
              time: new Date(l.at || l.createdAt || Date.now()).toLocaleTimeString(),
            }))
          )
        }
      } catch (err) {
        console.warn('Could not fetch deployment logs:', err)
      }
    }
    loadLogs()
    return () => {
      cancelled = true
    }
  }, [activeDeployment?.id])

  const handleRemoveTarget = async (targetId) => {
    if (!window.confirm('Remove this target from the project? Its environment variables and deploy history go with it. Files on the server are not touched.')) return
    try {
      await api(`/projects/${projectId}/targets/${targetId}`, { method: 'DELETE' })
      setServers((prev) => prev.filter((s) => s.id !== targetId))
    } catch (err) {
      showToast({ type: 'error', title: 'Target not removed', message: err.message || 'The target could not be removed.' })
    }
  }

  // Watch realtime logs when an active deployment is running
  useEffect(() => {
    if (!activeDeployment?.id || streamStatus !== 'RUNNING') return

    const unwatch = watchDeploy(activeDeployment.id, {
      onLines: (fresh) => {
        setLogs((prev) => {
          const mapped = fresh.map((l) => ({
            seq: l.seq,
            stream: l.stream,
            line: l.line || l.text,
            time: new Date(l.createdAt || Date.now()).toLocaleTimeString(),
          }))
          const existingSeqs = new Set(prev.map((l) => l.seq))
          const filtered = mapped.filter((l) => !existingSeqs.has(l.seq))
          return [...prev, ...filtered]
        })
        if (terminalBottomRef.current) {
          terminalBottomRef.current.scrollIntoView({ behavior: 'smooth' })
        }
      },
      onFinished: async (finished) => {
        const isSuccess = finished.status === 'SUCCESS'

        if (!isSuccess) {
          setStreamStatus('FAILED')
          setExitCode(finished.exitCode ?? 1)
          setActiveDeployment((prev) => ({
            ...prev,
            status: 'FAILED',
            duration: deployDuration(finished)
          }))
          refreshProject()
          return
        }

        setStreamStatus('SUCCESS')
        setExitCode(0)
        setActiveDeployment((prev) => ({
          ...prev,
          status: 'SUCCESS',
          duration: deployDuration(finished)
        }))
        showToast({
          type: 'success',
          title: 'Deploy finished',
          message: `Deploy #${finished.number || finished.id.slice(0, 8)} succeeded.`
        })
        refreshProject()
      }
    })

    return () => {
      unwatch()
    }
  }, [activeDeployment?.id, streamStatus])


  // Copy logs
  const copyLogStream = () => {
    const text = logs.map((l) => `[${l.time}] ${l.line || l.text}`).join('\n')
    navigator.clipboard.writeText(text)
    setCopiedLog(true)
    setTimeout(() => setCopiedLog(false), 2000)
  }

  // Download raw log
  const downloadRawLogs = () => {
    const text = logs.map((l) => `[${l.time}] [${l.stream || 'STDOUT'}] ${l.line || l.text}`).join('\n')
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `deploy-${activeDeployment?.id || 'log'}.log`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  // Step 1: Pre-Deployment Review & Commit Diff Inspection
  const handleDeploy = async (targetId = null, approved = false, overrideData = null) => {
    if (!canDeploy) return

    const targetObj = targetId ? servers.find((s) => s.id === targetId) : servers[0]
    const env = targetObj?.name?.toLowerCase().includes('staging') || targetObj?.name?.toLowerCase().includes('qa')
      ? 'staging'
      : 'production'

    const freezeCheck = checkFreezeStatus(env, role)
    if (freezeCheck.isBlocked && !freezeCheck.canBypass && !overrideData?.emergencyBypass) {
      showToast({
        type: 'error',
        title: 'Deployment Blocked by Change Freeze',
        message: `${env.toUpperCase()} is under active deployment freeze: "${freezeCheck.freeze.reason}". Releases are locked until ${new Date(freezeCheck.freeze.endsAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`
      })
      return
    }

    const activeDepId = targetId ? activeDeploymentsByTarget[targetId] : null
    const activeDep = activeDepId ? projectDeployments.find((d) => d.id === activeDepId) : null
    const commitSha = activeDep?.commitSha || targetObj?.commitSha || 'HEAD'

    // Policy-as-Code pre-flight guardrails check (unless already overridden)
    if (!overrideData?.emergencyBypass) {
      try {
        const policies = await getGuardrailPolicies()
        const enforced = (policies || []).filter((pol) => pol.id === 'safe_harbor_window')
        const evalResult = evaluateGuardrails({
          project,
          target: targetObj,
          environment: env,
          commitSha,
          author: role,
          role,
          policies: enforced
        })

        if (evalResult.hasBlockingViolation) {
          setPreflightEvaluation(evalResult)
          setPreflightTarget({ targetId, approved, targetObj, env, commitSha })
          return
        }
      } catch (err) {
        console.error('Guardrails evaluation error:', err)
      }
    }

    // Coming back from the pre-flight check with a bypass reason: deploy straight away.
    if (approved || overrideData?.emergencyBypass) {
      executeDeploy(targetId, true, overrideData?.emergencyBypass ? overrideData.bypassReason : null)
      return
    }

    setDiffModalTarget({
      targetId,
      targetName: targetObj?.name || 'All Target Servers',
      baseSha: activeDep?.commitSha || targetObj?.commitSha || null,
      targetRef: targetObj?.branch || settingBranch || 'main'
    })
  }

  // Step 2: Real API deployment trigger — executed after diff review or approval sign-off
  const executeDeploy = async (targetId = null, approved = false, emergencyBypass = null) => {
    if (!canDeploy) return

    setDeploying(true)
    setDeployError(null)
    const targetName = targetId ? (servers.find((s) => s.id === targetId)?.name || 'Target') : 'All servers'

    try {
      const idToDeploy = project?.id || projectId
      const payload = {
        ...(targetId ? { targetIds: [targetId] } : {}),
        ...(emergencyBypass ? { emergencyBypass } : {}),
      }
      const res = await api(`/projects/${idToDeploy}/deploy`, {
        method: 'POST',
        body: payload
      })
      const started = res?.started?.[0] || (Array.isArray(res) ? res[0] : res)
      if (started && started.id) {
        setActiveDeployment({
          id: started.id,
          number: started.number,
          status: started.status || 'RUNNING',
          targetName,
          commitSha: started.commitSha?.slice(0, 7) || null,
          trigger: triggerLabel(started) || 'you',
          duration: null
        })
        setStreamStatus('RUNNING')
        setExitCode(null)
        setLogs([
          {
            seq: 0,
            time: new Date().toLocaleTimeString(),
            line: `Deploy #${started.number || started.id.slice(0, 8)} queued for ${targetName}…`,
            stream: 'SYSTEM'
          }
        ])
        showToast({
          type: 'info',
          title: 'Deploy started',
          message: `Deploy #${started.number || started.id.slice(0, 8)} is queued for ${targetName}.`
        })
        refreshProject()
      }
    } catch (err) {
      console.error('Deployment execution error:', err)
      setDeployError(err.message || 'Failed to trigger deployment on the server.')
      setStreamStatus('FAILED')
      setExitCode(1)
      setLogs([
        {
          seq: 0,
          time: new Date().toLocaleTimeString(),
          line: `The deploy did not start: ${err.message || 'unknown error'}`,
          stream: 'STDERR'
        }
      ])
      showToast({
        type: 'error',
        title: 'Deploy not started',
        message: err.message || 'The server refused the deploy.'
      })
    } finally {
      setDeploying(false)
    }
  }

  // Resolve Target URL or default to Project base URL / homepage
  const resolveTargetProbeUrl = (target) => {
    if (target?.healthCheckUrl && target.healthCheckUrl.trim()) {
      return target.healthCheckUrl.trim()
    }
    if (target?.url) return target.url
    if (project?.url) return project.url

    // Auto-detect domain and subpath from hosting paths (e.g. /home/.../domains/rekovryltd.com/public_html/demo)
    const targetPath = target?.path || target?.targetDir || ''
    const hostingerMatch = targetPath.match(/\/domains\/([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})\/public_html(?:\/(.*?))?(?:\/current)?(?:\/public)?$/i)
    if (hostingerMatch) {
      const domain = hostingerMatch[1]
      const subpath = hostingerMatch[2] ? `/${hostingerMatch[2].replace(/^\/+|\/+$/g, '')}` : ''
      return `https://${domain}${subpath}`
    }

    const varWwwMatch = targetPath.match(/\/var\/www\/([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})(?:\/(.*?))?(?:\/current)?(?:\/public)?$/i)
    if (varWwwMatch) {
      const domain = varWwwMatch[1]
      const subpath = varWwwMatch[2] ? `/${varWwwMatch[2].replace(/^\/+|\/+$/g, '')}` : ''
      return `https://${domain}${subpath}`
    }
    return null
  }

  // The worker stops the deploy and the live stream reports the final status.
  const handleCancelDeploy = async () => {
    if (!canCancel || !activeDeployment?.id) return
    try {
      await api(`/deployments/${activeDeployment.id}/cancel`, { method: 'POST' })
      showToast({ type: 'info', title: 'Cancelling', message: 'The deploy will stop at its next step.' })
    } catch (err) {
      showToast({ type: 'error', title: 'Not cancelled', message: err.message || 'The deploy could not be cancelled.' })
    }
  }

  // Handle successful rollback initiation
  const handleRollbackSuccess = (started) => {
    if (started && started.id) {
      const targetName = started.target?.name || 'Target'
      setActiveDeployment({
        id: started.id,
        number: started.number,
        status: started.status || 'RUNNING',
        targetName,
        commitSha: started.commitSha?.slice(0, 7) || started.requestedSha?.slice(0, 7) || null,
        trigger: 'Rollback',
        duration: null
      })
      setStreamStatus('RUNNING')
      setExitCode(null)
      setLogs([
        {
          seq: 0,
          time: new Date().toLocaleTimeString(),
          line: `Rollback deployment #${started.number || started.id.slice(0, 8)} queued...`,
          stream: 'SYSTEM'
        }
      ])
      const consoleEl = document.getElementById('deployment-console-view')
      if (consoleEl) consoleEl.scrollIntoView({ behavior: 'smooth' })
      refreshProject()
    }
  }

  // Save project settings
  const handleSaveSettings = async (e) => {
    if (e) e.preventDefault()
    setIsSavingSettings(true)
    setSettingsSuccess(null)
    setSettingsError(null)

    try {
      if (settingUrl.trim()) {
        localStorage.setItem(`project_url_${projectId}`, settingUrl.trim())
      } else {
        localStorage.removeItem(`project_url_${projectId}`)
      }

      if (settingFramework) {
        localStorage.setItem(`project_framework_${projectId}`, settingFramework)
      }

      // Fields the API stores. Auto-deploy is sent as the switch shows it.
      const payload = {
        name: settingName.trim(),
        repoUrl: settingRepoUrl.trim(),
        defaultBranch: settingBranch.trim() || 'main',
        autoDeploy: Boolean(settingAutoDeploy)
      }
      await api(`/projects/${projectId}`, {
        method: 'PATCH',
        body: payload
      })
      setProject((prev) => ({ ...prev, ...payload, framework: settingFramework, url: settingUrl.trim() || null }))
      setSettingsSuccess('Project settings saved.')
      refreshProject()
    } catch (err) {
      console.error('Failed to update project settings:', err)
      setSettingsError(err.message || 'Failed to update project settings.')
    } finally {
      setIsSavingSettings(false)
    }
  }

  // Regenerate webhook secret
  const handleRegenerateWebhookSecret = async () => {
    if (!window.confirm('Make a new webhook secret? The current one stops working straight away, so pushes will not deploy until you update your Git provider.')) return
    setIsRegeneratingSecret(true)
    try {
      const res = await api(`/projects/${projectId}/webhook-secret`, {
        method: 'POST'
      })
      if (res?.webhookSecret) {
        setWebhookSecret(res.webhookSecret)
      }
      setSettingsSuccess('New webhook secret generated. Update it in your Git provider.')
    } catch (err) {
      console.error('Failed to regenerate webhook secret:', err)
      setSettingsError(err.message || 'Failed to regenerate webhook secret.')
    } finally {
      setIsRegeneratingSecret(false)
    }
  }

  // Dynamic server status counts
  const onlineCount = servers.filter((s) => s.status === 'SUCCESS').length
  const runningCount = servers.filter((s) => s.status === 'RUNNING' || s.status === 'QUEUED').length
  const failedCount = servers.filter((s) => s.status === 'FAILED').length

  const successes = projectDeployments.filter((d) => d.status === 'SUCCESS' && d.commitSha)
  const priorSuccess = successes.find((d, i) => i > 0 && d.commitSha !== successes[0]?.commitSha) || null


  return (
    <div className="space-y-6">
      <Link to="/projects" className="inline-flex items-center gap-1.5 text-[13px] text-app-muted hover:text-app-fg">
        <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
        Projects
      </Link>

      {/* 2. Modern Production Hero Card */}
      <ProjectHeroCard
        project={project}
        projectId={projectId}
        servers={servers}
        activeDeployment={activeDeployment}
        deploying={deploying}
        onDeploy={handleDeploy}
        onOpenRollback={priorSuccess ? () => setRollbackDeployment(priorSuccess) : undefined}
        onOpenEdit={() => setIsEditOpen(true)}
        onJumpToConsole={() => {
          setIsConsoleDismissed(false)
          setIsConsoleCollapsed(false)
          const el = document.getElementById('deployment-console-view')
          if (el) el.scrollIntoView({ behavior: 'smooth' })
        }}
        canDeploy={canDeploy}
        canManage={canManage}
        canRollback={canRollback}
        currentFramework={currentFramework}
      />

      {deployError && (
        <Alert tone="err" title="The deploy did not start" action={<Button size="sm" tone="ghost" onClick={() => setDeployError(null)}>Dismiss</Button>}>
          {deployError}
        </Alert>
      )}

      <Tabs
        value={activeTab}
        onChange={setActiveTab}
        items={[
          { id: 'Servers', label: 'Targets', count: servers.length },
          { id: 'Deployments', label: 'Deploys', count: projectDeployments.length },
          { id: 'Environment', label: 'Environment' },
          { id: 'Settings', label: 'Settings' },
        ]}
      />

      {/* 4. Tab Contents */}
      {activeTab === 'Servers' && (
        <ServersTab
          canDeploy={canDeploy}
          canManage={canManage}
          canRollback={canRollback}
          deploying={deploying}
          failedCount={failedCount}
          handleDeploy={handleDeploy}
          handleRemoveTarget={handleRemoveTarget}
          loading={loading}
          navigate={navigate}
          onlineCount={onlineCount}
          projectDeployments={projectDeployments}
          siteUrlFor={resolveTargetProbeUrl}
          runningCount={runningCount}
          servers={servers}
          setEditingTarget={setEditingTarget}
          setIsAddTargetOpen={setIsAddTargetOpen}
          setRollbackDeployment={setRollbackDeployment}
        />
      )}

      {/* Deployments Tab */}
      {activeTab === 'Deployments' && (
        <DeploymentsTab
          activeDeploymentsByTarget={activeDeploymentsByTarget}
          canRollback={canRollback}
          projectDeployments={projectDeployments}
          setActiveDeployment={setActiveDeployment}
          setExitCode={setExitCode}
          setRollbackDeployment={setRollbackDeployment}
          setStreamStatus={setStreamStatus}
        />
      )}

      {/* Environment Tab */}
      {activeTab === 'Environment' && (
        <EnvironmentManager
          projectId={projectId}
          targets={project?.targets?.length ? project.targets : servers}
          canManage={canManage}
          framework={currentFramework}
          onEnvUpdated={() => refreshProject()}
        />
      )}

      {/* Settings Tab */}
      {activeTab === 'Settings' && (
        <ProjectSettingsTab
          canManage={canManage}
          handleSaveSettings={handleSaveSettings}
          isSavingSettings={isSavingSettings}
          projectId={projectId}
          setIsDeleteOpen={setIsDeleteOpen}
          setSettingBranch={setSettingBranch}
          setSettingFramework={setSettingFramework}
          setSettingName={setSettingName}
          setSettingRepoUrl={setSettingRepoUrl}
          setSettingUrl={setSettingUrl}
          settingAutoDeploy={settingAutoDeploy}
          webhookSecret={webhookSecret}
          isRegeneratingSecret={isRegeneratingSecret}
          onRegenerateSecret={handleRegenerateWebhookSecret}
          deployKeyJustAdded={Boolean(location.state?.deployKeyAdded)}
          setSettingAutoDeploy={setSettingAutoDeploy}
          setSettingsError={setSettingsError}
          setSettingsSuccess={setSettingsSuccess}
          settingBranch={settingBranch}
          settingFramework={settingFramework}
          settingName={settingName}
          settingRepoUrl={settingRepoUrl}
          settingUrl={settingUrl}
          settingsError={settingsError}
          settingsSuccess={settingsSuccess}
        />
      )}

      {/* 5. Live Terminal Container */}
      {!isConsoleDismissed && (
        <LiveDeployConsole
          activeDeployment={activeDeployment}
          activeStepperStage={activeStepperStage}
          canCancel={canCancel}
          cleanedLogs={cleanedLogs}
          copiedLog={copiedLog}
          copyLogStream={copyLogStream}
          currentFramework={currentFramework}
          downloadRawLogs={downloadRawLogs}
          exitCode={exitCode}
          handleCancelDeploy={handleCancelDeploy}
          isConsoleCollapsed={isConsoleCollapsed}
          logFilterMode={logFilterMode}
          logSearch={logSearch}
          logs={logs}
          servers={servers}
          setActiveStepperStage={setActiveStepperStage}
          setIsConsoleCollapsed={setIsConsoleCollapsed}
          setIsConsoleDismissed={setIsConsoleDismissed}
          setLogFilterMode={setLogFilterMode}
          setLogSearch={setLogSearch}
          streamStatus={streamStatus}
          terminalBottomRef={terminalBottomRef}
          trueErrorCount={trueErrorCount}
        />
      )}

      {/* 6. Link Target Server Modal */}
      <AddTargetModal
        isOpen={isAddTargetOpen}
        onClose={() => setIsAddTargetOpen(false)}
        projectId={projectId}
        defaultBranch={project?.defaultBranch || 'main'}
        projectFramework={currentFramework}
        onTargetAdded={refreshProject}
      />

      {/* 7. Edit Project Modal */}
      {isEditOpen && (
        <EditProjectModal
          isOpen={isEditOpen}
          onClose={() => setIsEditOpen(false)}
          project={project}
          onProjectUpdated={(updated) => {
            setProject((prev) => ({ ...prev, ...updated }))
            refreshProject()
            setIsEditOpen(false)
          }}
        />
      )}

      {/* 8. Delete Project Modal */}
      {isDeleteOpen && (
        <DeleteProjectModal
          isOpen={isDeleteOpen}
          onClose={() => setIsDeleteOpen(false)}
          project={project}
          onProjectDeleted={() => {
            navigate('/projects')
          }}
        />
      )}

      {/* 9. Edit Target Modal */}
      {editingTarget && (
        <EditTargetModal
          isOpen={Boolean(editingTarget)}
          onClose={() => setEditingTarget(null)}
          projectId={projectId}
          target={editingTarget}
          projectFramework={currentFramework}
          onTargetUpdated={() => {
            refreshProject()
            setEditingTarget(null)
          }}
        />
      )}

      {/* 10. Rollback Modal */}
      {rollbackDeployment && (
        <RollbackModal
          isOpen={Boolean(rollbackDeployment)}
          onClose={() => setRollbackDeployment(null)}
          deployment={rollbackDeployment}
          onRollbackSuccess={handleRollbackSuccess}
        />
      )}

      {/* 12. Pre-Deployment Commit Diff & Changelog Modal */}
      {diffModalTarget && (
        <CommitDiffModal
          isOpen={Boolean(diffModalTarget)}
          onClose={() => setDiffModalTarget(null)}
          onConfirmDeploy={() => {
            const tId = diffModalTarget.targetId
            setDiffModalTarget(null)
            executeDeploy(tId, false)
          }}
          projectId={project?.id || projectId}
          projectName={project?.name || 'Project'}
          targetName={diffModalTarget.targetName}
          targetId={diffModalTarget.targetId}
          baseSha={diffModalTarget.baseSha}
          targetRef={diffModalTarget.targetRef}
          recentDeployments={projectDeployments}
        />
      )}


      {/* 14. Policy Pre-Flight Guardrails Evaluation Modal */}
      {preflightTarget && (
        <GuardrailsPreflightModal
          isOpen={Boolean(preflightTarget)}
          onClose={() => {
            setPreflightTarget(null)
            setPreflightEvaluation(null)
          }}
          evaluation={preflightEvaluation}
          onProceed={(overrideData) => {
            const savedTarget = preflightTarget
            setPreflightTarget(null)
            setPreflightEvaluation(null)
            handleDeploy(savedTarget.targetId, savedTarget.approved, overrideData)
          }}
          project={project}
          target={preflightTarget.targetObj}
          environment={preflightTarget.env}
          commitSha={preflightTarget.commitSha}
        />
      )}
    </div>
  )
}
