import { useState, useEffect, useMemo } from 'react'
import {
  KeyRound,
  Database,
  Terminal,
  Server,
  ArrowRightLeft,
} from 'lucide-react'
import { api } from '../services/api'
import { EnvVarsPanel } from './environment/EnvVarsPanel'
import { DatabasePanel } from './environment/DatabasePanel'
import { ArtisanPanel } from './environment/ArtisanPanel'
import { EnvDiffPanel } from './environment/EnvDiffPanel'

export function EnvironmentManager({ projectId, targets = [], canManage = true, onEnvUpdated, framework }) {
  const [selectedTargetId, setSelectedTargetId] = useState(targets[0]?.id || '')
  const [subTab, setSubTab] = useState('env') // 'env' | 'database' | 'artisan' | 'diff'
  const [showPresetsMenu, setShowPresetsMenu] = useState(false)

  // Resolve framework based on prop, stored preference, or target inference
  const effectiveFramework = useMemo(() => {
    if (framework) return framework
    const saved = localStorage.getItem(`project_framework_${projectId}`)
    if (saved) return saved
    if (targets.some((t) => t.postDeploy?.includes('artisan') || t.framework === 'laravel')) return 'laravel'
    if (targets.some((t) => t.postDeploy?.includes('pm2') || t.framework === 'node')) return 'node'
    return 'react'
  }, [framework, projectId, targets])

  const isArtisanSupported = effectiveFramework === 'laravel'
  const isDatabaseSupported = effectiveFramework === 'laravel' || effectiveFramework === 'node'

  // Automatically switch sub-tab if currently active sub-tab is unsupported for this framework
  useEffect(() => {
    if (subTab === 'artisan' && !isArtisanSupported) {
      setSubTab('env')
    } else if (subTab === 'database' && !isDatabaseSupported) {
      setSubTab('env')
    }
  }, [subTab, isArtisanSupported, isDatabaseSupported])
  
  // Env editor state
  const [envVars, setEnvVars] = useState([])
  const [rawEnvMode, setRawEnvMode] = useState(false)
  const [rawEnvText, setRawEnvText] = useState('')
  const [hiddenKeys, setHiddenKeys] = useState(new Set())
  const [loadingEnv, setLoadingEnv] = useState(false)
  const [savingEnv, setSavingEnv] = useState(false)
  const [envSuccess, setEnvSuccess] = useState(null)
  const [envError, setEnvError] = useState(null)
  const [filterKeyword, setFilterKeyword] = useState('')
  const [copiedEnv, setCopiedEnv] = useState(false)
  const [allMasked, setAllMasked] = useState(true)

  const handleCopyAsEnv = () => {
    const text = envVars
      .filter((v) => v.key && v.key.trim())
      .map((v) => `${v.key.trim()}=${v.value || ''}`)
      .join('\n')
    navigator.clipboard?.writeText(text)
    setCopiedEnv(true)
    setTimeout(() => setCopiedEnv(false), 2000)
  }

  const handleToggleMaskAll = () => {
    if (allMasked) {
      setHiddenKeys(new Set())
      setAllMasked(false)
    } else {
      setHiddenKeys(new Set(envVars.map((v) => v.id)))
      setAllMasked(true)
    }
  }

  const displayedVars = useMemo(() => {
    if (!filterKeyword.trim()) return envVars
    const kw = filterKeyword.toLowerCase().trim()
    return envVars.filter((v) => v.key.toLowerCase().includes(kw))
  }, [envVars, filterKeyword])

  // SQL Upload state
  const [sqlFile, setSqlFile] = useState(null)
  const [sqlFileName, setSqlFileName] = useState('')
  const [sqlFileSize, setSqlFileSize] = useState(0)
  const [sqlContent, setSqlContent] = useState('')
  const [dbName, setDbName] = useState('')
  const [dbUser, setDbUser] = useState('')
  const [dbPass, setDbPass] = useState('')
  const [dbHost, setDbHost] = useState('127.0.0.1')
  const [dbPort, setDbPort] = useState('3306')
  const [isImportingSql, setIsImportingSql] = useState(false)
  const [sqlImportResult, setSqlImportResult] = useState(null)
  const [sqlImportError, setSqlImportError] = useState(null)

  // Artisan state
  const [artisanCmd, setArtisanCmd] = useState('')
  const [isRunningArtisan, setIsRunningArtisan] = useState(false)
  const [artisanOutput, setArtisanOutput] = useState(null)
  const [artisanError, setArtisanError] = useState(null)

  // Diff & Compare state
  const [diffTargetBId, setDiffTargetBId] = useState(targets[1]?.id || targets[0]?.id || '')
  const [diffVarsB, setDiffVarsB] = useState({})
  const [loadingDiff, setLoadingDiff] = useState(false)
  const [diffFilter, setDiffFilter] = useState('all') // 'all' | 'missing' | 'mismatch'
  const [diffSyncSuccess, setDiffSyncSuccess] = useState(null)

  // Update selected target when targets prop loads
  useEffect(() => {
    if (!selectedTargetId && targets.length > 0) {
      setSelectedTargetId(targets[0].id)
    }
    if (targets.length > 1 && (!diffTargetBId || diffTargetBId === selectedTargetId)) {
      setDiffTargetBId(targets.find((t) => t.id !== selectedTargetId)?.id || targets[0].id)
    }
  }, [targets, selectedTargetId, diffTargetBId])

  // Fetch target environment variables whenever selected target changes
  useEffect(() => {
    if (!selectedTargetId) return

    const fetchEnv = async () => {
      setLoadingEnv(true)
      setEnvError(null)
      setEnvSuccess(null)
      try {
        // Try getting full decrypted env vars
        const res = await api(`/targets/${selectedTargetId}/env-full`).catch(() => null)
        let varsMap = {}
        if (res && res.vars) {
          varsMap = res.vars
        } else {
          // Fallback to keys
          const keysRes = await api(`/targets/${selectedTargetId}/env`).catch(() => null)
          if (keysRes && Array.isArray(keysRes.keys)) {
            keysRes.keys.forEach((k) => {
              varsMap[k] = ''
            })
          }
        }

        const entries = Object.entries(varsMap).map(([key, value]) => ({
          id: Math.random().toString(36).substring(2, 9),
          key,
          value: String(value || '')
        }))

        setEnvVars(entries)
        setRawEnvText(entries.map((e) => `${e.key}=${e.value}`).join('\n'))

        // Pre-populate DB credentials for SQL upload tab if available
        if (varsMap.DB_DATABASE) setDbName(varsMap.DB_DATABASE)
        if (varsMap.DB_USERNAME) setDbUser(varsMap.DB_USERNAME)
        if (varsMap.DB_PASSWORD) setDbPass(varsMap.DB_PASSWORD)
        if (varsMap.DB_HOST) setDbHost(varsMap.DB_HOST)
        if (varsMap.DB_PORT) setDbPort(varsMap.DB_PORT)

        // Hide values for sensitive keys by default
        const sensitive = new Set()
        entries.forEach((e) => {
          if (/PASS|KEY|SECRET|TOKEN|AUTH/i.test(e.key)) {
            sensitive.add(e.id)
          }
        })
        setHiddenKeys(sensitive)
      } catch (err) {
        console.error('Failed to load target env:', err)
        setEnvError('Failed to load environment variables for this target.')
      } finally {
        setLoadingEnv(false)
      }
    }

    fetchEnv()
  }, [selectedTargetId])

  // Fetch Target B env when in Diff tab
  const fetchDiffTargetB = async (targetId) => {
    if (!targetId) return
    setLoadingDiff(true)
    try {
      const res = await api(`/targets/${targetId}/env-full`).catch(() => null)
      let varsMap = {}
      if (res && res.vars) {
        varsMap = res.vars
      } else {
        const keysRes = await api(`/targets/${targetId}/env`).catch(() => null)
        if (keysRes && Array.isArray(keysRes.keys)) {
          keysRes.keys.forEach((k) => {
            varsMap[k] = ''
          })
        }
      }
      setDiffVarsB(varsMap)
    } catch (err) {
      console.error('Failed to load target B env for diff:', err)
      setDiffVarsB({})
    } finally {
      setLoadingDiff(false)
    }
  }

  useEffect(() => {
    if (subTab === 'diff' && diffTargetBId) {
      fetchDiffTargetB(diffTargetBId)
    }
  }, [subTab, diffTargetBId])

  // Compute diff comparison between selectedTargetId (A) and diffTargetBId (B)
  const diffComparison = useMemo(() => {
    const mapA = {}
    envVars.forEach((e) => {
      if (e.key) mapA[e.key] = e.value
    })
    const mapB = diffVarsB || {}
    const allKeys = Array.from(new Set([...Object.keys(mapA), ...Object.keys(mapB)])).sort()

    return allKeys.map((k) => {
      const inA = k in mapA
      const inB = k in mapB
      const valA = inA ? mapA[k] : undefined
      const valB = inB ? mapB[k] : undefined

      let status = 'MATCH'
      if (inA && !inB) status = 'MISSING_IN_B'
      else if (!inA && inB) status = 'MISSING_IN_A'
      else if (valA !== valB) status = 'MISMATCH'

      return { key: k, valA, valB, inA, inB, status }
    })
  }, [envVars, diffVarsB])

  const handleSyncKeyToB = async (key, val) => {
    if (!diffTargetBId) return
    try {
      const updatedMap = { ...diffVarsB, [key]: val }
      await api(`/targets/${diffTargetBId}/env`, {
        method: 'PUT',
        body: { vars: updatedMap }
      })
      setDiffVarsB(updatedMap)
      setDiffSyncSuccess(`Synced "${key}" to destination target.`)
      setTimeout(() => setDiffSyncSuccess(null), 3000)
    } catch (err) {
      console.error('Failed to sync key:', err)
    }
  }

  const handleSyncAllMissingToB = async () => {
    if (!diffTargetBId) return
    const missing = diffComparison.filter((d) => d.status === 'MISSING_IN_B')
    if (missing.length === 0) return

    try {
      const updatedMap = { ...diffVarsB }
      missing.forEach((m) => {
        updatedMap[m.key] = m.valA
      })
      await api(`/targets/${diffTargetBId}/env`, {
        method: 'PUT',
        body: { vars: updatedMap }
      })
      setDiffVarsB(updatedMap)
      setDiffSyncSuccess(`Successfully synced ${missing.length} missing variable(s) to destination target.`)
      setTimeout(() => setDiffSyncSuccess(null), 3000)
    } catch (err) {
      console.error('Failed to sync missing keys:', err)
    }
  }

  // Switch between Table and Raw Text modes
  const handleToggleRawMode = () => {
    if (!rawEnvMode) {
      // Switching to Raw: compile entries to text
      const text = envVars.map((e) => `${e.key}=${e.value}`).join('\n')
      setRawEnvText(text)
      setRawEnvMode(true)
    } else {
      // Switching to Table: parse text to entries
      const lines = rawEnvText.split('\n')
      const newEntries = []
      lines.forEach((line) => {
        const trimmed = line.trim()
        if (!trimmed || trimmed.startsWith('#')) return
        const idx = trimmed.indexOf('=')
        if (idx > 0) {
          const key = trimmed.slice(0, idx).trim()
          let val = trimmed.slice(idx + 1).trim()
          // remove surrounding quotes if present
          if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
            val = val.slice(1, -1)
          }
          newEntries.push({
            id: Math.random().toString(36).substring(2, 9),
            key,
            value: val
          })
        }
      })
      setEnvVars(newEntries)
      setRawEnvMode(false)
    }
  }

  // Add variable row
  const handleAddVar = () => {
    setEnvVars((prev) => [
      ...prev,
      { id: Math.random().toString(36).substring(2, 9), key: '', value: '' }
    ])
  }

  // Remove variable row
  const handleRemoveVar = (id) => {
    setEnvVars((prev) => prev.filter((e) => e.id !== id))
  }

  // Update key/value in entry
  const handleUpdateVar = (id, field, val) => {
    setEnvVars((prev) =>
      prev.map((e) => (e.id === id ? { ...e, [field]: val } : e))
    )
  }

  // Toggle eye visibility
  const toggleVisibility = (id) => {
    setHiddenKeys((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  // Load Laravel Env Template
  const loadLaravelPreset = () => {
    // Laravel's APP_KEY: 32 random bytes from the browser's cryptographic generator, base64.
    // No weaker fallback: without crypto.getRandomValues the key is left blank to fill in
    // with `php artisan key:generate --show`.
    let autoKey = ''
    if (globalThis.crypto?.getRandomValues) {
      const bytes = globalThis.crypto.getRandomValues(new Uint8Array(32))
      autoKey = 'base64:' + btoa(String.fromCharCode(...bytes))
    }

    const template = [
      { key: 'APP_NAME', value: 'Laravel App' },
      { key: 'APP_ENV', value: 'production' },
      { key: 'APP_KEY', value: autoKey },
      { key: 'APP_DEBUG', value: 'false' },
      { key: 'APP_URL', value: 'https://example.com' },
      { key: 'LOG_CHANNEL', value: 'stack' },
      { key: 'LOG_LEVEL', value: 'error' },
      { key: 'DB_CONNECTION', value: 'mysql' },
      { key: 'DB_HOST', value: '127.0.0.1' },
      { key: 'DB_PORT', value: '3306' },
      { key: 'DB_DATABASE', value: 'laravel_db' },
      { key: 'DB_USERNAME', value: 'root' },
      { key: 'DB_PASSWORD', value: '' },
      { key: 'BROADCAST_DRIVER', value: 'log' },
      { key: 'CACHE_DRIVER', value: 'file' },
      { key: 'FILESYSTEM_DISK', value: 'local' },
      { key: 'QUEUE_CONNECTION', value: 'database' },
      { key: 'SESSION_DRIVER', value: 'file' },
      { key: 'SESSION_LIFETIME', value: '120' }
    ]

    const entries = template.map((t) => ({
      id: Math.random().toString(36).substring(2, 9),
      key: t.key,
      value: t.value
    }))
    setEnvVars(entries)
    setRawEnvText(entries.map((e) => `${e.key}=${e.value}`).join('\n'))
    setEnvSuccess('Populated full Laravel environment template with generated APP_KEY.')
  }

  // Load React (Vite / CRA) Env Template
  const loadReactPreset = () => {
    const template = [
      { key: 'VITE_API_URL', value: 'https://api.example.com/api/v1' },
      { key: 'VITE_APP_NAME', value: 'React Application' },
      { key: 'VITE_APP_ENV', value: 'production' },
      { key: 'PORT', value: '3000' }
    ]

    const entries = template.map((t) => ({
      id: Math.random().toString(36).substring(2, 9),
      key: t.key,
      value: t.value
    }))
    setEnvVars(entries)
    setRawEnvText(entries.map((e) => `${e.key}=${e.value}`).join('\n'))
    setEnvSuccess('Populated React (Vite) environment template.')
  }

  // Load Node.js / Express Env Template
  const loadNodePreset = () => {
    const template = [
      { key: 'NODE_ENV', value: 'production' },
      { key: 'PORT', value: '3000' },
      { key: 'APP_URL', value: 'https://example.com' },
      { key: 'DB_HOST', value: '127.0.0.1' },
      { key: 'DB_PORT', value: '5432' },
      { key: 'DB_DATABASE', value: 'app_db' },
      { key: 'DB_USERNAME', value: 'postgres' },
      { key: 'DB_PASSWORD', value: '' },
      { key: 'JWT_SECRET', value: 'change_me_super_secret_jwt_key' }
    ]

    const entries = template.map((t) => ({
      id: Math.random().toString(36).substring(2, 9),
      key: t.key,
      value: t.value
    }))
    setEnvVars(entries)
    setRawEnvText(entries.map((e) => `${e.key}=${e.value}`).join('\n'))
    setEnvSuccess('Populated Node.js / Express environment template.')
  }

  // Save Environment Variables
  const handleSaveEnv = async () => {
    if (!selectedTargetId) return
    setSavingEnv(true)
    setEnvError(null)
    setEnvSuccess(null)

    try {
      let finalMap = {}
      if (rawEnvMode) {
        const lines = rawEnvText.split('\n')
        lines.forEach((line) => {
          const trimmed = line.trim()
          if (!trimmed || trimmed.startsWith('#')) return
          const idx = trimmed.indexOf('=')
          if (idx > 0) {
            const k = trimmed.slice(0, idx).trim()
            let v = trimmed.slice(idx + 1).trim()
            if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
              v = v.slice(1, -1)
            }
            if (k) finalMap[k] = v
          }
        })
      } else {
        envVars.forEach((e) => {
          const k = e.key.trim()
          if (k) {
            finalMap[k] = e.value
          }
        })
      }

      await api(`/targets/${selectedTargetId}/env`, {
        method: 'PUT',
        body: { vars: finalMap }
      })

      setEnvSuccess(`Successfully saved ${Object.keys(finalMap).length} environment variables.`)
      if (onEnvUpdated) onEnvUpdated()

      // Also update database defaults
      if (finalMap.DB_DATABASE) setDbName(finalMap.DB_DATABASE)
      if (finalMap.DB_USERNAME) setDbUser(finalMap.DB_USERNAME)
      if (finalMap.DB_PASSWORD) setDbPass(finalMap.DB_PASSWORD)
      if (finalMap.DB_HOST) setDbHost(finalMap.DB_HOST)
      if (finalMap.DB_PORT) setDbPort(finalMap.DB_PORT)
    } catch (err) {
      console.error('Failed to save env:', err)
      setEnvError(err.message || 'Failed to save environment variables. Ensure variable names match [A-Z_0-9].')
    } finally {
      setSavingEnv(false)
    }
  }

  // Handle SQL File Selection
  const handleSqlFileChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    setSqlFile(file)
    setSqlFileName(file.name)
    setSqlFileSize((file.size / (1024 * 1024)).toFixed(2))
    setSqlImportError(null)
    setSqlImportResult(null)

    const reader = new FileReader()
    reader.onload = (event) => {
      setSqlContent(event.target.result)
    }
    reader.onerror = () => {
      setSqlImportError('Could not read the selected SQL file.')
    }
    reader.readAsText(file)
  }

  // Handle SQL Import Execution
  const handleImportSql = async (e) => {
    e.preventDefault()
    if (!selectedTargetId) return
    if (!sqlContent.trim()) {
      setSqlImportError('Please select a valid .sql file containing SQL queries or dump data.')
      return
    }

    if (!dbName.trim()) {
      setSqlImportError('Target Database name is required.')
      return
    }

    setIsImportingSql(true)
    setSqlImportError(null)
    setSqlImportResult(null)

    try {
      const res = await api(`/targets/${selectedTargetId}/import-sql`, {
        method: 'POST',
        body: {
          sqlContent,
          dbName: dbName.trim(),
          dbUser: dbUser.trim() || undefined,
          dbPass: dbPass !== undefined ? dbPass : undefined,
          dbHost: dbHost.trim() || undefined,
          dbPort: dbPort.trim() || undefined,
        }
      })

      setSqlImportResult(res?.message || `Successfully imported ${sqlFileName} into database '${dbName}'!`)
    } catch (err) {
      console.error('SQL import failed:', err)
      setSqlImportError(err.message || 'Failed to import SQL dump to remote database.')
    } finally {
      setIsImportingSql(false)
    }
  }

  // Handle Artisan Command Run
  const handleRunArtisan = async (commandToRun) => {
    const cmd = commandToRun || artisanCmd
    if (!selectedTargetId || !cmd.trim()) return

    setIsRunningArtisan(true)
    setArtisanError(null)
    setArtisanOutput(null)

    try {
      const res = await api(`/targets/${selectedTargetId}/artisan`, {
        method: 'POST',
        body: { command: cmd.trim() }
      })

      setArtisanOutput({
        command: cmd.trim(),
        exitCode: res.exitCode,
        output: res.output || '(No output returned)',
        ok: res.ok
      })
    } catch (err) {
      console.error('Artisan execution failed:', err)
      setArtisanError(err.message || 'Failed to execute artisan command.')
    } finally {
      setIsRunningArtisan(false)
    }
  }

  if (targets.length === 0) {
    return (
      <div className="bg-app-surface border border-app-line-strong rounded-[8px] p-10 text-center shadow-xs">
        <Server className="w-10 h-10 text-app-subtle mx-auto mb-3 stroke-[1.5]" />
        <h3 className="text-[15px] font-semibold text-app-fg">No Target Server Configured</h3>
        <p className="text-[12px] text-app-muted mt-1 max-w-md mx-auto">
          Please add a deployment target server in the <strong>Servers</strong> tab first to manage environment variables, upload databases, or execute artisan commands.
        </p>
      </div>
    )
  }

  const currentTarget = targets.find((t) => t.id === selectedTargetId) || targets[0]

  return (
    <div className="space-y-4">
      {/* Target Selector & Sub-Navigation */}
      <div className="bg-app-surface border border-app-line-strong rounded-[8px] p-4 shadow-xs flex flex-wrap items-center justify-between gap-4">
        {/* Target Picker */}
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-[6px] bg-app-info-soft text-app-accent-text flex items-center justify-center shrink-0">
            <Server className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[10px] font-mono uppercase text-app-muted font-semibold">Active Destination Target</div>
            <select
              value={selectedTargetId}
              onChange={(e) => setSelectedTargetId(e.target.value)}
              className="text-[13px] font-semibold text-app-fg bg-transparent outline-none cursor-pointer border-b border-dotted border-app-accent"
            >
              {targets.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name || t.server?.name || t.host} ({t.targetDir || t.path})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Sub-tab pills - dynamically filtered by project framework */}
        <div className="flex items-center gap-1.5 p-1 bg-app-raised border border-app-line-strong rounded-[6px] overflow-x-auto scrollbar-none max-w-full">
          <button
            type="button"
            onClick={() => setSubTab('env')}
            className={`shrink-0 whitespace-nowrap px-3 py-1.5 rounded-[4px] text-[12px] font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
 subTab === 'env'
 ? 'bg-app-surface text-app-accent-text shadow-2xs font-semibold'
 : 'text-app-muted hover:text-app-fg'
 }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>.env Variables</span>
          </button>

          {isDatabaseSupported && (
            <button
              type="button"
              onClick={() => setSubTab('database')}
              className={`shrink-0 whitespace-nowrap px-3 py-1.5 rounded-[4px] text-[12px] font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
 subTab === 'database'
 ? 'bg-app-surface text-app-accent-text shadow-2xs font-semibold'
 : 'text-app-muted hover:text-app-fg'
 }`}
            >
              <Database className="w-3.5 h-3.5" />
              <span>Custom DB (.sql) Upload</span>
            </button>
          )}

          {isArtisanSupported && (
            <button
              type="button"
              onClick={() => setSubTab('artisan')}
              className={`shrink-0 whitespace-nowrap px-3 py-1.5 rounded-[4px] text-[12px] font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
 subTab === 'artisan'
 ? 'bg-app-surface text-app-accent-text shadow-2xs font-semibold'
 : 'text-app-muted hover:text-app-fg'
 }`}
            >
              <Terminal className="w-3.5 h-3.5" />
              <span>Artisan &amp; Migrations</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setSubTab('diff')}
            className={`shrink-0 whitespace-nowrap px-3 py-1.5 rounded-[4px] text-[12px] font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
 subTab === 'diff'
 ? 'bg-app-surface text-app-accent-text shadow-2xs font-semibold'
 : 'text-app-muted hover:text-app-fg'
 }`}
          >
            <ArrowRightLeft className="w-3.5 h-3.5" />
            <span>Compare &amp; Sync</span>
          </button>
        </div>
      </div>

      {/* SUB-TAB 1: ENVIRONMENT VARIABLES */}
      {subTab === 'env' && (
        <EnvVarsPanel
          canManage={canManage}
          allMasked={allMasked}
          copiedEnv={copiedEnv}
          currentTarget={currentTarget}
          displayedVars={displayedVars}
          effectiveFramework={effectiveFramework}
          envError={envError}
          envSuccess={envSuccess}
          envVars={envVars}
          filterKeyword={filterKeyword}
          handleAddVar={handleAddVar}
          handleCopyAsEnv={handleCopyAsEnv}
          handleRemoveVar={handleRemoveVar}
          handleSaveEnv={handleSaveEnv}
          handleToggleMaskAll={handleToggleMaskAll}
          handleToggleRawMode={handleToggleRawMode}
          handleUpdateVar={handleUpdateVar}
          hiddenKeys={hiddenKeys}
          loadLaravelPreset={loadLaravelPreset}
          loadNodePreset={loadNodePreset}
          loadReactPreset={loadReactPreset}
          loadingEnv={loadingEnv}
          rawEnvMode={rawEnvMode}
          rawEnvText={rawEnvText}
          savingEnv={savingEnv}
          setEnvError={setEnvError}
          setEnvSuccess={setEnvSuccess}
          setFilterKeyword={setFilterKeyword}
          setRawEnvText={setRawEnvText}
          setShowPresetsMenu={setShowPresetsMenu}
          showPresetsMenu={showPresetsMenu}
          toggleVisibility={toggleVisibility}
        />
      )}

      {/* SUB-TAB 2: CUSTOM DB (.SQL) UPLOAD */}
      {subTab === 'database' && (
        <DatabasePanel
          canManage={canManage}
          dbHost={dbHost}
          dbName={dbName}
          dbPass={dbPass}
          dbPort={dbPort}
          dbUser={dbUser}
          handleImportSql={handleImportSql}
          handleSqlFileChange={handleSqlFileChange}
          isImportingSql={isImportingSql}
          setDbHost={setDbHost}
          setDbName={setDbName}
          setDbPass={setDbPass}
          setDbPort={setDbPort}
          setDbUser={setDbUser}
          setSqlImportError={setSqlImportError}
          setSqlImportResult={setSqlImportResult}
          sqlFile={sqlFile}
          sqlFileName={sqlFileName}
          sqlFileSize={sqlFileSize}
          sqlImportError={sqlImportError}
          sqlImportResult={sqlImportResult}
        />
      )}

      {/* SUB-TAB 3: ARTISAN & MIGRATION CONSOLE */}
      {subTab === 'artisan' && (
        <ArtisanPanel
          canManage={canManage}
          artisanCmd={artisanCmd}
          artisanError={artisanError}
          artisanOutput={artisanOutput}
          currentTarget={currentTarget}
          handleRunArtisan={handleRunArtisan}
          isRunningArtisan={isRunningArtisan}
          setArtisanCmd={setArtisanCmd}
        />
      )}

      {/* SUB-TAB 4: COMPARE & SYNC (.ENV DIFF) */}
      {subTab === 'diff' && (
        <EnvDiffPanel
          targets={targets}
          canManage={canManage}
          diffComparison={diffComparison}
          diffFilter={diffFilter}
          diffSyncSuccess={diffSyncSuccess}
          diffTargetBId={diffTargetBId}
          handleSyncAllMissingToB={handleSyncAllMissingToB}
          handleSyncKeyToB={handleSyncKeyToB}
          loadingDiff={loadingDiff}
          selectedTargetId={selectedTargetId}
          setDiffFilter={setDiffFilter}
          setDiffTargetBId={setDiffTargetBId}
        />
      )}
    </div>
  )
}
