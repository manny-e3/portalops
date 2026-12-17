import { useState, useEffect, useMemo } from 'react'
import {
  Server,
  Folder,
  Loader2,
  Activity,
  RefreshCw,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Sliders,
} from 'lucide-react'
import { api } from '../services/api'
import { Modal, Alert } from './app/ui'
import { encodeScript } from '../utils/scriptEncoding'

import { FRAMEWORK_LABELS, TARGET_PRESETS, isWindowsServer, selectBestPresetForServer } from '../utils/targetPresets'

// Re-exported for existing imports.
export { FRAMEWORK_LABELS, TARGET_PRESETS, isWindowsServer, selectBestPresetForServer }

export function AddTargetModal({
  isOpen,
  onClose,
  projectId,
  defaultBranch = 'main',
  projectFramework = 'react',
  onTargetAdded
}) {
  const [servers, setServers] = useState([])
  const [loadingServers, setLoadingServers] = useState(false)
  const [name, setName] = useState('')
  const [serverId, setServerId] = useState('')
  const [path, setPath] = useState('')
  const [branch, setBranch] = useState(defaultBranch || 'main')
  const [preDeploy, setPreDeploy] = useState('')
  const [postDeploy, setPostDeploy] = useState('')
  const [healthCheckUrl, setHealthCheckUrl] = useState('')
  const [selectedPresetId, setSelectedPresetId] = useState('')
  const [isAtomicSymlink, setIsAtomicSymlink] = useState(false)
  const [showAdvancedScript, setShowAdvancedScript] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState(null)

  const selectedServer = servers.find((s) => s.id === serverId)
  const isWindows = isWindowsServer(selectedServer)

  // Filter presets compatible with current server OS and project framework
  const compatiblePresets = useMemo(() => {
    return TARGET_PRESETS.filter((preset) => {
      // 1. Never show Docker presets
      if (preset.framework === 'docker' || preset.architecture === 'docker') return false

      // 2. Strict OS match: Linux server never shows Windows; Windows server never shows Linux
      if (isWindows && !preset.isWindows) return false
      if (!isWindows && preset.isWindows) return false

      // 3. Framework match: filter strictly by projectFramework
      if (projectFramework) {
        if (projectFramework === 'custom') {
          return preset.framework === 'custom' || preset.framework === 'any'
        }
        return preset.framework === projectFramework
      }

      return true
    })
  }, [isWindows, projectFramework])

  const displayedPresets = compatiblePresets.length > 0
    ? compatiblePresets
    : TARGET_PRESETS.filter((p) => isWindows ? p.isWindows : !p.isWindows)

  const applyPresetForServer = (srv) => {
    const chosen = selectBestPresetForServer(srv, projectFramework)
    if (chosen) {
      setSelectedPresetId(chosen.id)
      setPostDeploy(chosen.script)
      setIsAtomicSymlink(chosen.architecture === 'atomic-symlink')
    }
  }

  useEffect(() => {
    if (!isOpen) return
    setError(null)
    setName('')
    setPath('')
    setBranch(defaultBranch || 'main')
    setPreDeploy('')
    setHealthCheckUrl('')

    // Automatically match the preset for the project's selected framework
    const matchedPreset = selectBestPresetForServer(null, projectFramework)
    if (matchedPreset) {
      setSelectedPresetId(matchedPreset.id)
      setPostDeploy(matchedPreset.script)
      setIsAtomicSymlink(matchedPreset.architecture === 'atomic-symlink')
    }

    const fetchServers = async () => {
      setLoadingServers(true)
      try {
        const res = await api('/servers')
        const items = Array.isArray(res) ? res : res?.items || []
        const valid = items.filter(Boolean)
        setServers(valid)
        if (valid.length === 1) {
          const first = valid[0]
          setServerId(first.id)
          setName(`Production (${first.name || first.host})`)
          applyPresetForServer(first)
        } else {
          setServerId('')
        }
      } catch (err) {
        console.error('Failed to fetch servers for target modal:', err)
        setError('Failed to load registered servers.')
      } finally {
        setLoadingServers(false)
      }
    }

    fetchServers()
  }, [isOpen, defaultBranch, projectFramework])

  if (!isOpen) return null

  const handleServerChange = (newServerId) => {
    setServerId(newServerId)
    const found = servers.find((s) => s.id === newServerId)
    if (found) {
      setName(`Production (${found.name || found.host})`)
      applyPresetForServer(found)
    }
  }

  const handleSelectPreset = (preset) => {
    setSelectedPresetId(preset.id)
    setPostDeploy(preset.script)
    setIsAtomicSymlink(preset.architecture === 'atomic-symlink')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)

    if (!serverId) {
      setError('Please select a destination server.')
      return
    }

    if (!name.trim()) {
      setError('Target name is required.')
      return
    }

    const trimmedPath = path.trim()
    if (!trimmedPath) {
      setError('Target deployment directory is required.')
      return
    }

    const isUnixAbsolute = trimmedPath.startsWith('/')
    const isWindowsAbsolute = /^[a-zA-Z]:[/\\]/.test(trimmedPath)

    if (!isUnixAbsolute && !isWindowsAbsolute) {
      setError('Target path must be an absolute path (e.g. /home/username/public_html or C:/xampp/htdocs).')
      return
    }

    if (trimmedPath.includes('..')) {
      setError('Target path cannot contain relative .. traversal.')
      return
    }

    setIsSubmitting(true)

    try {
      const payload = {
        name: name.trim(),
        serverId,
        path: trimmedPath,
        branch: branch.trim() || null,
        preDeploy: encodeScript(preDeploy),
        postDeploy: encodeScript(postDeploy),
      }
      if (healthCheckUrl.trim()) {
        payload.healthCheckUrl = healthCheckUrl.trim()
      } else {
        payload.healthCheckUrl = null
      }

      let res
      try {
        res = await api(`/projects/${projectId}/targets`, {
          method: 'POST',
          body: payload
        })
      } catch (apiErr) {
        // If the backend strictly rejects healthCheckUrl, retry without it
        const isHealthCheckUnrecognized =
          apiErr?.message?.includes('healthCheckUrl') ||
          apiErr?.details?.fields?.some?.((f) => f.field === 'healthCheckUrl' || f.message?.includes('healthCheckUrl'))

        if (isHealthCheckUnrecognized) {
          delete payload.healthCheckUrl
          res = await api(`/projects/${projectId}/targets`, {
            method: 'POST',
            body: payload
          })
        } else {
          throw apiErr
        }
      }

      if (onTargetAdded) {
        onTargetAdded({
          ...res,
          ...payload,
          healthCheckUrl: healthCheckUrl.trim() || null,
        })
      }
      onClose()
    } catch (err) {
      console.error('Failed to add target server to project:', err)
      const isDuplicatePath =
        err?.code === 'ALREADY_EXISTS' ||
        err?.message?.includes('already exists') ||
        err?.details?.fields?.includes?.('Target_serverId_path_key') ||
        (typeof err?.details?.fields === 'string' && err.details.fields.includes('Target_serverId_path_key'))

      if (isDuplicatePath) {
        setError(
          `The destination path "${trimmedPath}" is already linked to this server. Two deployment targets cannot share the exact same folder. Please specify a different path (e.g. /home/travaiqc/app) or edit the existing target in the list.`
        )
      } else {
        setError(err.message || 'Failed to link target server. Please check your inputs.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Modal open onClose={isSubmitting ? undefined : onClose} size="lg" title="Add target" description="A folder on one of your servers that this project deploys to.">
      <div>
        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <Alert tone="err">{error}</Alert>}

          {/* Select Server */}
          <div>
            <label className="block text-[11px] font-mono uppercase tracking-wider font-semibold text-app-muted mb-1">
              DESTINATION SERVER <span className="text-app-err">*</span>
            </label>
            {loadingServers ? (
              <div className="h-[36px] px-3 bg-app-raised border border-app-line-strong rounded-[6px] flex items-center gap-2 text-[12px] text-app-muted">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-app-accent-text" />
                <span>Loading available servers...</span>
              </div>
            ) : servers.length === 0 ? (
              <div className="p-3 bg-app-warn-soft border border-app-warn/40 rounded-[6px] text-app-warn text-[12px]">
                No servers registered in the portal yet. Please register a server in the <strong>Environments</strong> tab first.
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {servers.map((s) => {
                  const isSelected = s.id === serverId
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => handleServerChange(s.id)}
                      className={`h-[38px] px-3.5 rounded-[6px] border text-left inline-flex items-center gap-2 transition-all cursor-pointer ${
 isSelected
 ? 'border-app-accent bg-app-ok-soft text-app-accent-text ring-2 ring-app-accent/20 shadow-xs font-semibold'
 : 'border-app-line-strong bg-app-surface hover:border-app-line-strong text-app-fg font-medium'
 }`}
                    >
                      <Server className={`w-4 h-4 shrink-0 ${isSelected ? 'text-app-accent-text': 'text-app-muted'}`} />
                      <span className="text-[13px]">{s.name}</span>
                      {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-app-accent-text shrink-0" />}
                    </button>
                  )
                })}
              </div>
            )}

          </div>

          {/* Target Name */}
          <div>
            <label className="block text-[11px] font-mono uppercase tracking-wider font-semibold text-app-muted mb-1">
              TARGET NAME <span className="text-app-err">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Production (Live cPanel)"
              className="w-full h-[36px] px-3 bg-app-surface border border-app-line-strong rounded-[6px] text-[13px] text-app-fg outline-none focus:border-app-accent focus:ring-2 focus:ring-app-accent/20"
              required
            />
          </div>

          {/* Deployment Directory */}
          <div>
            <label className="block text-[11px] font-mono uppercase tracking-wider font-semibold text-app-muted mb-1">
              ABSOLUTE DEPLOYMENT PATH <span className="text-app-err">*</span>
            </label>
            <div className="relative flex items-center">
              <Folder className="w-3.5 h-3.5 text-app-muted absolute left-3 pointer-events-none" />
              <input
                type="text"
                value={path}
                onChange={(e) => setPath(e.target.value)}
                placeholder="/home/username/public_html or /var/www/site"
                className="w-full h-[36px] pl-8 pr-3 bg-app-surface border border-app-line-strong rounded-[6px] text-[12px] font-mono text-app-fg outline-none focus:border-app-accent focus:ring-2 focus:ring-app-accent/20"
                required
              />
            </div>
            <p className="text-[10px] text-app-muted mt-1">
              The full destination path on the remote machine where files will be cloned or extracted.
            </p>
          </div>

          {/* Framework & Deployment Preset */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center gap-2">
                <label className="text-[11px] font-mono uppercase tracking-wider font-semibold text-app-muted">
                  DEPLOYMENT RECIPE
                </label>
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-app-ok-soft text-app-accent-text border border-app-ok/40">
                  <CheckCircle2 className="w-3 h-3 text-app-ok" />
                  Auto-Matched
                </span>
              </div>
            </div>

            {/* Smart Stack Banner */}
            <div className="p-2.5 bg-app-surface border border-app-line rounded-[6px] mb-2 text-[11px] text-app-muted flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-app-fg">Project Stack:</span>
                <span className="px-2 py-0.5 rounded font-mono font-bold bg-app-info-soft text-app-accent-text border border-app-info/40">
                  {FRAMEWORK_LABELS[projectFramework] || projectFramework}
                </span>
                <span className="text-app-subtle">•</span>
                <span className="font-semibold text-app-fg">Server OS:</span>
                <span className={`px-2 py-0.5 rounded font-mono font-semibold ${isWindows ? 'bg-app-info-soft text-app-info border border-app-info/40': 'bg-app-ok-soft text-app-ok border-app-ok/40'}`}>
                  {isWindows ? 'Windows Server' : 'Linux / Unix VPS'}
                </span>
              </div>
              <span className="text-[10px] text-app-ok font-medium hidden sm:inline">
                Picked for this stack and server
              </span>
            </div>

            {/* Filtered Compatible Presets Grid */}
            <div className={`grid ${displayedPresets.length > 1 ? 'grid-cols-2' : 'grid-cols-1'} gap-2 mb-2`}>
              {displayedPresets.map((preset) => {
                const isSelected = selectedPresetId === preset.id
                const isRecommended = preset.architecture === 'atomic-symlink' || preset.id === 'react-spa' || preset.id === 'custom' || preset.id.startsWith('windows')
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset)}
                    className={`text-left p-2.5 rounded-[6px] border transition-all cursor-pointer ${
 isSelected
 ? 'border-app-accent bg-app-ok-soft text-app-accent-text ring-2 ring-app-accent/20 shadow-xs'
 : 'border-app-line-strong bg-app-surface hover:border-app-line-strong hover:bg-app-surface'
 }`}
                  >
                    <div className="text-[12px] font-bold flex items-center justify-between gap-1.5">
                      <span className={isSelected ? 'text-app-accent-text' : 'text-app-fg'}>
                        {preset.label}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        {isRecommended && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-app-ok-soft text-app-ok border border-app-ok/40">
                            Recommended
                          </span>
                        )}
                        {preset.architecture === 'atomic-symlink' && (
                          <span className="px-1 py-0.2 rounded text-[9px] font-mono font-bold bg-app-info-soft text-app-accent-text border border-app-info/40">
                            Zero-Downtime
                          </span>
                        )}
                        {preset.architecture === 'cpanel-sftp' && (
                          <span className="px-1 py-0.2 rounded text-[9px] font-mono font-bold bg-app-warn-soft text-app-warn border border-app-warn/40">
                            Zero-Shell
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-[10px] text-app-muted leading-tight mt-1">
                      {preset.desc}
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Architecture Mode: Atomic Zero-Downtime Symlink Toggle (Laravel & Node.js backend apps only) */}
          {(projectFramework === 'laravel' || projectFramework === 'node') && (
            <div className="p-3 bg-app-surface border border-app-line-strong rounded-[6px] space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className={`w-7 h-7 rounded-[4px] flex items-center justify-center shrink-0 ${isAtomicSymlink ? 'bg-app-ok-soft text-app-accent-text': 'bg-app-raised text-app-muted'}`}>
                    <RefreshCw className={`w-3.5 h-3.5 ${isAtomicSymlink ? 'animate-spin' : ''}`} style={{ animationDuration: '6s' }} />
                  </div>
                  <div>
                    <div className="text-[12px] font-bold text-app-fg flex items-center gap-1.5">
                      <span>Atomic Zero-Downtime Symlink Deployment</span>
                      {isAtomicSymlink && (
                        <span className="px-1.5 py-0.2 rounded text-[9px] font-mono font-semibold bg-app-ok-soft text-app-accent-text border border-app-ok/40">
                          Enabled
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-app-muted">
                      Builds into <code className="font-mono text-app-fg">/releases/[ts]</code> and atomically points <code className="font-mono text-app-accent-text">/current</code> symlink.
                    </div>
                  </div>
                </div>

                <label className="relative inline-flex items-center cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={isAtomicSymlink}
                    onChange={(e) => {
                      const checked = e.target.checked
                      setIsAtomicSymlink(checked)
                      if (checked) {
                        const atomicPreset = TARGET_PRESETS.find((p) => p.architecture === 'atomic-symlink' && p.framework === projectFramework)
                        if (atomicPreset) {
                          setSelectedPresetId(atomicPreset.id)
                          setPostDeploy(atomicPreset.script)
                        }
                      } else {
                        const standardPreset = selectBestPresetForServer(selectedServer, projectFramework)
                        if (standardPreset) {
                          setSelectedPresetId(standardPreset.id)
                          setPostDeploy(standardPreset.script)
                        }
                      }
                    }}
                    className="sr-only peer"
                  />
                  <div className="w-8 h-4 bg-app-line-strong peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-app-line after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-app-accent"></div>
                </label>
              </div>

              {isAtomicSymlink && (
                <div className="bg-app-surface p-2.5 rounded border border-app-ok/40 text-[10px] font-mono space-y-1.5">
                  <div className="flex items-center justify-between text-app-fg">
                    <span className="text-app-muted">Target Base:</span>
                    <span className="font-semibold">{path ? path : '/var/www/my-app'}</span>
                  </div>
                  <div className="flex items-center justify-between text-app-fg">
                    <span className="text-app-muted">Active Symlink:</span>
                    <span className="text-app-accent-text font-bold">{path ? `${path}/current` : '/var/www/my-app/current'} ──&gt; /releases/[timestamp]</span>
                  </div>
                  <div className="flex items-center justify-between text-app-fg">
                    <span className="text-app-muted">Shared Storage:</span>
                    <span>{path ? `${path}/shared/.env` : '/var/www/my-app/shared/.env'} &amp; storage/</span>
                  </div>
                  <div className="text-[10px] font-sans text-app-muted pt-1.5 border-t border-app-line">
                    <strong>Server Config:</strong> Point your web server document root to <code className="text-app-accent-text bg-app-ok-soft px-1 py-0.5 rounded font-mono">{path ? `${path}/current/public` : '/var/www/my-app/current/public'}</code>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Advanced: Customize Deployment Hook Script Accordion */}
          <div className="border border-app-line-strong rounded-[6px] overflow-hidden bg-app-surface">
            <button
              type="button"
              onClick={() => setShowAdvancedScript(!showAdvancedScript)}
              className="w-full px-3.5 py-2.5 flex items-center justify-between text-left hover:bg-app-raised transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <Sliders className="w-3.5 h-3.5 text-app-accent-text" />
                <span className="text-[12px] font-semibold text-app-fg">Deployment Hook Script</span>
                <span className="text-[10px] text-app-muted font-mono">
                  (Auto-configured for {projectFramework.toUpperCase()})
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-app-accent-text font-medium">
                <span>{showAdvancedScript ? 'Hide Script' : 'Customize Script'}</span>
                {showAdvancedScript ? (
                  <ChevronDown className="w-3.5 h-3.5 text-app-accent-text" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-app-accent-text" />
                )}
              </div>
            </button>

            {showAdvancedScript && (
              <div className="p-3.5 border-t border-app-line bg-app-surface space-y-2 animate-in fade-in duration-150">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-mono uppercase tracking-wider font-semibold text-app-muted">
                    POST-DEPLOY HOOK SCRIPT
                  </label>
                  <span className="text-[10px] font-mono text-app-accent-text">
                    Auto-filled for {projectFramework.toUpperCase()}
                  </span>
                </div>
                <div className="relative">
                  <textarea
                    value={postDeploy}
                    onChange={(e) => {
                      setPostDeploy(e.target.value)
                      // If content modified away from preset, clear active selection
                      const matched = TARGET_PRESETS.find((p) => p.script === e.target.value)
                      setSelectedPresetId(matched ? matched.id : null)
                    }}
                    rows={7}
                    placeholder="e.g. composer install --no-dev or npm run build"
                    className="w-full p-2.5 bg-app-surface border border-app-line-strong rounded-[6px] text-[11px] font-mono text-app-fg outline-none focus:border-app-accent focus:ring-2 focus:ring-app-accent/20 leading-relaxed"
                  />
                </div>
                <p className="text-[10px] text-app-muted">
                  Runs in the target folder after the code is fetched and .env is written. A failing command fails the deploy.
                </p>
              </div>
            )}
          </div>

          {/* Reliability & Governance Settings */}
          <div className="p-3 bg-app-raised border border-app-line-strong rounded-[6px] space-y-3">
            <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider font-bold text-app-accent-text">
              <Activity className="w-3.5 h-3.5" />
              <span>Site</span>
            </div>

            {/* Health Check Probe URL */}
            <div>
              <label className="block text-[11px] font-medium text-app-fg mb-1">
                Site URL (optional)
              </label>
              <input
                type="text"
                value={healthCheckUrl}
                onChange={(e) => setHealthCheckUrl(e.target.value)}
                placeholder="https://example.com"
                className="w-full h-[32px] px-2.5 bg-app-surface border border-app-line-strong rounded-[4px] text-[12px] font-mono text-app-fg outline-none focus:border-app-accent"
              />
              <p className="text-[10px] text-app-muted mt-0.5">
                The address this target serves. Used for the Open site link and to tell whether the app runs at the domain root.
              </p>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="pt-3 border-t border-app-line flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="h-[34px] px-3.5 rounded-[6px] border border-app-line-strong bg-app-surface hover:bg-app-raised text-[12px] font-medium text-app-fg transition-colors cursor-pointer w-full sm:w-auto"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || servers.length === 0}
              className="h-[34px] px-4 rounded-[6px] bg-app-accent hover:bg-app-accent active:bg-app-accent-hover text-app-accent-fg text-[12px] font-medium flex items-center justify-center gap-1.5 transition-colors shadow-xs cursor-pointer disabled:opacity-50 w-full sm:w-auto"
            >
              {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isSubmitting ? 'Adding…' : 'Add target'}</span>
            </button>
          </div>
        </form>
      </div>
    </Modal>
  )
}
