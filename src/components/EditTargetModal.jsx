import { useState, useEffect, useMemo } from 'react'
import {
  Folder,
  Loader2,
  Check,
  CheckCircle2,
  Activity,
  RefreshCw,
  ChevronDown,
  ChevronRight,
  Sliders,
} from 'lucide-react'
import { api } from '../services/api'
import { Modal, Alert } from './app/ui'
import { TARGET_PRESETS, isWindowsServer, FRAMEWORK_LABELS, selectBestPresetForServer } from '../utils/targetPresets'
import { encodeScript, decodeScript } from '../utils/scriptEncoding'

export function EditTargetModal({ isOpen, onClose, projectId, target, projectFramework = 'react', onTargetUpdated }) {
  const [name, setName] = useState('')
  const [path, setPath] = useState('')
  const [branch, setBranch] = useState('main')
  const [preDeploy, setPreDeploy] = useState('')
  const [postDeploy, setPostDeploy] = useState('')
  const [healthCheckUrl, setHealthCheckUrl] = useState('')
  const [selectedPresetId, setSelectedPresetId] = useState(null)
  const [isAtomicSymlink, setIsAtomicSymlink] = useState(false)
  const [showAdvancedScript, setShowAdvancedScript] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(false)

  const isWindows = isWindowsServer(target?.server)

  const compatiblePresets = useMemo(() => {
    return TARGET_PRESETS.filter((preset) => {
      // 1. Docker excluded
      if (preset.framework === 'docker' || preset.architecture === 'docker') return false

      // 2. Strict OS match
      if (isWindows && !preset.isWindows) return false
      if (!isWindows && preset.isWindows) return false

      // 3. Framework match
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

  useEffect(() => {
    if (target && isOpen) {
      setName(target.name || '')
      setPath(target.path || target.targetDir || '')
      setBranch(target.branch || 'main')
      setPreDeploy(decodeScript(target.preDeploy || ''))
      const currentScript = decodeScript(target.postDeploy || '')
      setPostDeploy(currentScript)
      setHealthCheckUrl(target.healthCheckUrl || '')

      // Detect matching preset
      const matched = TARGET_PRESETS.find((p) => p.script === currentScript)
      setSelectedPresetId(matched ? matched.id : null)
      setIsAtomicSymlink(
        matched?.architecture === 'atomic-symlink' ||
        currentScript.includes('/releases/') ||
        currentScript.includes('ln -sfn')
      )

      setError(null)
      setSuccess(false)
    }
  }, [target, isOpen])

  if (!isOpen || !target) return null

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    setSuccess(false)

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
      // 2. Backend target schema strictly allows name, path, branch, preDeploy, postDeploy (and healthCheckUrl)
      // Unrecognized keys like autoRollbackOnFailure and requiresApproval must NOT be sent to the backend
      const payload = {
        name: name.trim(),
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
        res = await api(`/projects/${projectId}/targets/${target.id}`, {
          method: 'PATCH',
          body: payload
        })
      } catch (apiErr) {
        // If the backend strictly rejects healthCheckUrl, retry without it
        const isHealthCheckUnrecognized =
          apiErr?.message?.includes('healthCheckUrl') ||
          apiErr?.details?.fields?.some?.((f) => f.field === 'healthCheckUrl' || f.message?.includes('healthCheckUrl'))

        if (isHealthCheckUnrecognized) {
          delete payload.healthCheckUrl
          res = await api(`/projects/${projectId}/targets/${target.id}`, {
            method: 'PATCH',
            body: payload
          })
        } else {
          throw apiErr
        }
      }

      setSuccess(true)
      if (onTargetUpdated) {
        onTargetUpdated({
          ...(res || target),
          ...payload,
          healthCheckUrl: healthCheckUrl.trim() || null,
        })
      }
      onClose()
    } catch (err) {
      console.error('Failed to update target:', err)
      if (
        err?.code === 'ALREADY_EXISTS' ||
        err?.message?.includes('already exists') ||
        err?.details?.fields?.includes('Target_serverId_path_key')
      ) {
        setError(`The path "${trimmedPath}" is already used by another target on this server. Please specify a unique path.`)
      } else {
        setError(err.message || 'Failed to update target. Please check your inputs.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Modal open onClose={isSubmitting ? undefined : onClose} size="lg" title={`Edit ${target.name || 'target'}`} description="Folder, branch and deploy commands.">
      <div>
        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <Alert tone="err">{error}</Alert>}

          {success && (
            <div className="p-3 bg-app-ok-soft border border-app-ok/40 rounded-[6px] flex items-center gap-2 text-app-ok text-[12px]">
              <Check className="w-4 h-4 shrink-0" />
              <span>Target updated successfully.</span>
            </div>
          )}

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
                ✓ Compatible with target server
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
                    onClick={() => {
                      setSelectedPresetId(preset.id)
                      setPostDeploy(preset.script)
                      setIsAtomicSymlink(preset.architecture === 'atomic-symlink')
                    }}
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
                    <div className="text-[10px] text-app-muted leading-tight mt-0.5">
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
                      Builds into <code className="font-mono text-app-fg">/releases/[ts]</code> and atomically updates <code className="font-mono text-app-accent-text">/current</code> symlink.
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
                        const standardPreset = selectBestPresetForServer(target?.server, projectFramework)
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
                    onChange={(e) => setPostDeploy(e.target.value)}
                    rows={6}
                    placeholder="e.g. composer install --no-dev or npm run build"
                    className="w-full p-2.5 bg-app-surface border border-app-line-strong rounded-[6px] text-[11px] font-mono text-app-fg outline-none focus:border-app-accent focus:ring-2 focus:ring-app-accent/20 leading-relaxed"
                  />
                </div>
                <p className="text-[10px] text-app-muted">
                  Commands executed automatically in target root immediately following git checkout and .env injection.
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
              disabled={isSubmitting}
              className="h-[34px] px-3.5 rounded-[6px] border border-app-line-strong bg-app-surface hover:bg-app-raised text-[12px] font-medium text-app-fg transition-colors cursor-pointer w-full sm:w-auto"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="h-[34px] px-4 rounded-[6px] bg-app-accent hover:bg-app-accent active:bg-app-accent-hover text-app-accent-fg text-[12px] font-medium flex items-center justify-center gap-1.5 transition-colors shadow-xs cursor-pointer disabled:opacity-50 w-full sm:w-auto"
            >
              {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isSubmitting ? 'Saving…' : 'Save target'}</span>
            </button>
          </div>
        </form>
      </div>
    </Modal>
  )
}
