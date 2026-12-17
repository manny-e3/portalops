import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import {
  FolderGit2,
  GitBranch,
  Copy,
  Check,
  CheckCircle2,
  ArrowLeft,
  Rocket,
  Loader2,
  AlertCircle,
  Atom,
  Layers,
  Terminal,
  FileCode2,
  Zap,
  Info,
  Globe,
  Lock
} from 'lucide-react'
import { api } from '../services/api'
import { GitHubRepoPicker } from '../components/GitHubRepoPicker'

export const FRAMEWORKS = [
  {
    id: 'node',
    name: 'Node.js / PM2 (Next.js / Express / NestJS)',
    badge: 'PM2 / Node 20+',
    badgeColor: 'bg-app-ok-soft text-app-ok border-app-ok/40',
    description: 'Auto-generates npm ci, build, and zero-downtime PM2 reload for API or SSR microservices.',
    recipe: 'npm ci && npm run build && (pm2 restart ecosystem.config.js || pm2 reload app || pm2 start dist/main.js --name app)',
    icon: Terminal,
  },
  {
    id: 'laravel',
    name: 'PHP / Laravel',
    badge: 'Artisan / PHP-FPM',
    badgeColor: 'bg-app-warn-soft text-app-warn border-app-warn/40',
    description: 'Automates Composer dependencies, database migrations, artisan route/config cache, and PHP-FPM reload.',
    recipe: 'composer install --no-dev --prefer-dist --optimize-autoloader && php artisan migrate --force && php artisan config:cache && php artisan route:cache && (systemctl reload php8.2-fpm || systemctl reload php-fpm || true)',
    icon: Layers,
  },
  {
    id: 'react',
    name: 'Static / SPA (React / Vue / Vite)',
    badge: 'Vite / Nginx',
    badgeColor: 'bg-app-info-soft text-app-accent-text border-app-info/40',
    description: 'Builds optimized client production bundle and atomically rsyncs assets to the server web root.',
    recipe: 'npm ci && npm run build && rsync -av --delete dist/ /var/www/html/',
    icon: Atom,
  },
  {
    id: 'custom',
    name: 'Custom / Static',
    badge: 'Universal',
    badgeColor: 'bg-app-raised text-app-muted border-app-line-strong',
    description: 'Generic HTML/CSS or custom script deployment with full lifecycle hook freedom.',
    recipe: '# Add custom deployment commands here\necho "Deploying application..."',
    icon: FileCode2,
  },
]

export function CreateProjectView() {
  const navigate = useNavigate()

  // Framework selection
  const [selectedFramework, setSelectedFramework] = useState('react')

  // Form State
  const [projectName, setProjectName] = useState('')
  const [defaultBranch, setDefaultBranch] = useState('main')
  const [repoUrl, setRepoUrl] = useState('')
  const [projectUrl, setProjectUrl] = useState('')
  // Private repository: a deploy key made for the project, or the person's own private key.
  const [isPrivate, setIsPrivate] = useState(false)
  const [keyMode, setKeyMode] = useState('generate')
  const [ownKey, setOwnKey] = useState('')
  const [copiedRepo, setCopiedRepo] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState(null)
  const [nameError, setNameError] = useState(null)
  const [repoError, setRepoError] = useState(null)

  const handleCopy = (text, type) => {
    navigator.clipboard?.writeText(text)
    if (type === 'repo') {
      setCopiedRepo(true)
      setTimeout(() => setCopiedRepo(false), 2000)
    }
  }

  const handleCreateProject = async () => {
    setNameError(null)
    setRepoError(null)
    setSubmitError(null)

    let hasError = false
    if (!projectName.trim()) {
      setNameError('Project name is required.')
      hasError = true
    }
    if (!repoUrl.trim()) {
      setRepoError('Repository URL is required.')
      hasError = true
    }

    if (isPrivate && keyMode === 'paste' && !/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(ownKey)) {
      setSubmitError('Paste the whole private key, from -----BEGIN … PRIVATE KEY----- to the END line, or let PortalOps generate one.')
      hasError = true
    }

    if (hasError) {
      setSubmitError((prev) => prev || 'Please fill in the required fields highlighted in red below.')
      return
    }

    let cleanRepoUrl = repoUrl.trim().replace(/^["']+|["']+$/g, '')
    const strippedProtocol = cleanRepoUrl.replace(/^https?:\/\//i, '')
    if (strippedProtocol.startsWith('github_pat_') || strippedProtocol.startsWith('ghp_') || strippedProtocol.startsWith('glpat-')) {
      if (!cleanRepoUrl.includes('@github.com') && !cleanRepoUrl.includes('@gitlab.com') && !cleanRepoUrl.includes('@bitbucket.org')) {
        const tokenErr = 'You entered an access token without a repository URL. Format: https://<token>@github.com/<owner>/<repo>.git'
        setRepoError(tokenErr)
        setSubmitError(tokenErr)
        return
      }
    }
    if (!cleanRepoUrl.startsWith('http://') && !cleanRepoUrl.startsWith('https://') && !cleanRepoUrl.startsWith('git@') && !cleanRepoUrl.startsWith('ssh://')) {
      cleanRepoUrl = `https://${cleanRepoUrl}`
    }

    setIsSubmitting(true)
    setSubmitError(null)

    try {
      const res = await api('/projects', {
        method: 'POST',
        body: {
          name: projectName.trim(),
          repoUrl: cleanRepoUrl,
          defaultBranch: defaultBranch.trim() || 'main',
          autoDeploy: false,
        },
      })

      if (res?.id) {
        localStorage.setItem(`project_framework_${res.id}`, selectedFramework)
        if (projectUrl.trim()) {
          localStorage.setItem(`project_url_${res.id}`, projectUrl.trim())
        }
      }

      // The key is set once the project exists. If that fails, the project is still made and the
      // Settings tab offers the key again.
      let deployKeyAdded = false
      if (isPrivate && res?.id) {
        try {
          await api(`/projects/${res.id}/deploy-key`, {
            method: 'PUT',
            body: keyMode === 'paste' ? { privateKey: ownKey } : { generate: true },
          })
          deployKeyAdded = true
        } catch (keyErr) {
          console.warn('Deploy key not saved:', keyErr.message)
        }
      }

      navigate(`/projects/${res?.id || ''}`, { state: { framework: selectedFramework, deployKeyAdded: deployKeyAdded || isPrivate } })
    } catch (err) {
      console.error('Project creation failed:', err)
      const isDuplicateName =
        err?.code === 'ALREADY_EXISTS' ||
        err?.message?.includes('already exists') ||
        err?.details?.fields === 'Project_name_key' ||
        (typeof err?.details?.fields === 'string' && err.details.fields.includes('name'))

      if (isDuplicateName) {
        const dupMsg = `A project named "${projectName.trim()}" already exists. Please choose a different name.`
        setNameError(dupMsg)
        setSubmitError(dupMsg)
      } else if (err.details?.fields && Array.isArray(err.details.fields)) {
        const detailsMsg = err.details.fields
          .map((f) => `${f.field.replace(/^(body|query|params)\./, '')}: ${f.message}`)
          .join(', ')
        setSubmitError(detailsMsg || err.message || 'Validation failed.')
      } else {
        setSubmitError(err.message || 'Failed to create project. Please try again.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const selectedFw = FRAMEWORKS.find((f) => f.id === selectedFramework) || FRAMEWORKS[0]
  const FwIcon = selectedFw.icon

  const isFormValid = Boolean(projectName.trim() && repoUrl.trim())

  return (
    <div className="space-y-6 max-w-[1240px] mx-auto pb-20">
      {/* Top Header & Breadcrumb */}
      <div>
        <div className="flex items-center gap-1.5 text-[11px] font-mono text-app-muted">
          <Link to="/projects" className="hover:text-app-fg transition-colors">
            Projects
          </Link>
          <span>/</span>
          <span className="text-app-fg font-medium">New project</span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-2">
          <div>
            <h1 className="text-[26px] font-bold text-app-fg tracking-tight">
              Create new project
            </h1>
            <p className="text-[13px] text-app-muted mt-1">
              Configure code source, automated build hooks, remote SSH execution, and encrypted secrets.
            </p>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => navigate('/projects')}
              className="flex-1 sm:flex-initial justify-center h-[34px] px-3.5 rounded-[6px] bg-app-surface border border-app-line-strong hover:bg-app-raised text-app-fg text-[12px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Cancel</span>
            </button>
            <button
              type="button"
              onClick={handleCreateProject}
              disabled={isSubmitting}
              className="flex-1 sm:flex-initial justify-center h-[34px] px-4 rounded-[6px] bg-app-accent hover:bg-app-accent active:bg-app-accent-hover text-app-accent-fg text-[12px] font-medium flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Creating...</span>
                </>
              ) : (
                <>
                  <Rocket className="w-3.5 h-3.5" />
                  <span>Create Project</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Project Form (8 cols) */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-app-surface border border-app-line-strong rounded-[8px] overflow-hidden shadow-xs">
            <div className="px-4 sm:px-6 py-4 border-b border-app-line flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-app-surface">
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-[5px] bg-app-info-soft text-app-accent-text flex items-center justify-center shrink-0">
                  <FolderGit2 className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="font-semibold text-[14px] text-app-fg">
                    Application Architecture &amp; Source Repository
                  </h2>
                  <p className="text-[12px] text-app-muted mt-0.5">
                    Select your target runtime stack and provide git credentials for automated pulls.
                  </p>
                </div>
              </div>
              <span
                className={`self-start sm:self-auto px-2 py-0.5 rounded-[4px] font-mono text-[10px] font-semibold border ${isFormValid
 ? 'bg-app-ok-soft text-app-ok border-app-ok/40'
 : 'bg-app-raised text-app-muted border-app-line-strong'
 }`}
              >
                {isFormValid ? '✓ READY' : 'PROJECT SETUP'}
              </span>
            </div>

            <div className="p-4 sm:p-6 space-y-6">
              {/* Top Submit Error Banner */}
              {submitError && (
                <div className="p-3.5 rounded-[6px] bg-app-err-soft border border-app-err/40 text-app-err text-[13px] flex items-center gap-2 animate-in fade-in">
                  <AlertCircle className="w-4 h-4 shrink-0 text-app-err" />
                  <span className="font-medium">{submitError}</span>
                </div>
              )}

              {/* Framework Selector */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-[11px] font-mono uppercase font-semibold text-app-muted">
                    APPLICATION FRAMEWORK <span className="text-app-err">*</span>
                  </label>
                  <span className="text-[11px] text-app-muted">
                    Loads build scripts and recommended environment keys
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                  {FRAMEWORKS.map((fw) => {
                    const isSelected = selectedFramework === fw.id
                    const IconComponent = fw.icon
                    return (
                      <button
                        key={fw.id}
                        type="button"
                        onClick={() => setSelectedFramework(fw.id)}
                        className={`text-left p-3 rounded-[8px] border transition-all cursor-pointer relative ${isSelected
 ? 'border-app-accent bg-app-accent-soft ring-2 ring-app-accent/20 shadow-xs'
 : 'border-app-line-strong bg-app-surface hover:border-app-line-strong hover:bg-app-surface'
 }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <div
                            className={`w-7 h-7 rounded-[6px] flex items-center justify-center ${isSelected ? 'bg-app-accent text-app-accent-fg': 'bg-app-raised text-app-muted'
 }`}
                          >
                            <IconComponent className="w-4 h-4" />
                          </div>
                          <span
                            className={`text-[9px] font-mono uppercase font-semibold px-1.5 py-0.5 rounded border ${fw.badgeColor}`}
                          >
                            {fw.badge}
                          </span>
                        </div>
                        <div className="font-semibold text-[13px] text-app-fg">
                          {fw.name}
                        </div>
                        <p className="text-[11px] text-app-muted mt-1 line-clamp-2 leading-relaxed">
                          {fw.description}
                        </p>
                      </button>
                    )
                  })}
                </div>

                {/* 1-Click Stack Recipe Preview */}
                {selectedFw?.recipe && (
                  <div className="mt-3.5 p-3.5 rounded-[8px] border border-app-ok/40 bg-app-ok-soft space-y-2 animate-in fade-in duration-150">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Zap className="w-4 h-4 text-app-ok" />
                        <span className="text-[12px] font-bold text-app-fg">
                          1-Click Stack Recipe: {selectedFw.name}
                        </span>
                      </div>
                      <span className="text-[10px] font-mono text-app-ok font-semibold bg-app-surface px-2 py-0.5 rounded border border-app-ok/40">
                        AUTO-GENERATED RECIPE
                      </span>
                    </div>
                    <div className="p-2.5 rounded-[6px] bg-app-code text-app-accent-text font-mono text-[11px] overflow-x-auto whitespace-pre-wrap break-all border border-white/10">
                      {selectedFw.recipe}
                    </div>
                    <p className="text-[11px] text-app-muted">
                      This recipe will be automatically applied when you create deployment targets for this project.
                    </p>
                  </div>
                )}
              </div>

              {/* GitHub Repository Importer */}
              <GitHubRepoPicker
                selectedRepoUrl={repoUrl}
                onSelectRepo={(repo) => {
                  setProjectName(repo.name)
                  setRepoUrl(repo.cloneUrl)
                  setDefaultBranch(repo.defaultBranch || 'main')
                  setNameError(null)
                  setRepoError(null)
                  setSubmitError(null)
                }}
              />

              {/* Project Name & Default Branch */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-8">
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-[12px] font-medium text-app-fg">
                      Project Name <span className="text-app-err">*</span>
                    </label>
                    {projectName && (
                      <span className="text-[10px] font-mono text-app-muted">
                        slug: {projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    value={projectName}
                    onChange={(e) => {
                      setProjectName(e.target.value)
                      setNameError(null)
                      setSubmitError(null)
                    }}
                    placeholder="e.g. travaiq-react-frontend"
                    className={`w-full h-[36px] px-3 bg-app-surface border rounded-[6px] text-[13px] text-app-fg outline-none transition-colors ${
 nameError
 ? 'border-app-err focus:border-app-err focus:ring-1 focus:ring-app-err'
 : 'border-app-line-strong focus:border-app-accent focus:ring-1 focus:ring-app-accent'
 }`}
                    required
                  />
                  {nameError && (
                    <p className="text-[11px] text-app-err mt-1 flex items-center gap-1 font-medium">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{nameError}</span>
                    </p>
                  )}
                </div>
                <div className="md:col-span-4">
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-[12px] font-medium text-app-fg">
                      Default Git Branch
                    </label>
                    <span className="px-1.5 py-0.5 rounded-[3px] bg-app-raised text-[10px] font-mono text-app-muted border border-app-line">
                      HEAD
                    </span>
                  </div>
                  <div className="relative">
                    <GitBranch className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-app-muted" />
                    <input
                      type="text"
                      value={defaultBranch}
                      onChange={(e) => setDefaultBranch(e.target.value)}
                      className="w-full h-[36px] pl-8 pr-3 bg-app-surface border border-app-line-strong rounded-[6px] text-[13px] font-mono text-app-fg outline-none focus:border-app-accent focus:ring-1 focus:ring-app-accent"
                    />
                  </div>
                </div>
              </div>

              {/* Repository URL */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[12px] font-medium text-app-fg">
                    Git Repository URL <span className="text-app-err">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setRepoUrl('https://github.com/manny-e3/valeristech.git')
                      setRepoError(null)
                      setSubmitError(null)
                    }}
                    className="text-[11px] text-app-accent-text hover:underline font-mono cursor-pointer"
                  >
                    Use sample repository
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <FolderGit2 className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-app-muted" />
                    <input
                      type="text"
                      value={repoUrl}
                      onChange={(e) => {
                        setRepoUrl(e.target.value)
                        setRepoError(null)
                        setSubmitError(null)
                      }}
                      placeholder="git@github.com:organization/project.git or https://github.com/..."
                      className={`w-full h-[36px] pl-8 pr-3 bg-app-surface border rounded-[6px] text-[13px] font-mono text-app-fg outline-none transition-colors ${
 repoError
 ? 'border-app-err focus:border-app-err focus:ring-1 focus:ring-app-err'
 : 'border-app-line-strong focus:border-app-accent focus:ring-1 focus:ring-app-accent'
 }`}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(repoUrl, 'repo')}
                    disabled={!repoUrl}
                    className="h-[36px] px-3 rounded-[6px] bg-app-surface border border-app-line-strong hover:bg-app-raised text-app-fg text-[12px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {copiedRepo ? <Check className="w-3.5 h-3.5 text-app-ok" /> : <Copy className="w-3.5 h-3.5 text-app-muted" />}
                    <span>Copy</span>
                  </button>
                </div>
                {repoError && (
                  <p className="text-[11px] text-app-err mt-1 flex items-center gap-1 font-medium">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{repoError}</span>
                  </p>
                )}
              </div>

              {/* Private repository: deploy key */}
              <div className="rounded-[8px] border border-app-line p-3.5 space-y-3">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input type="checkbox" className="mt-0.5" checked={isPrivate} onChange={(e) => setIsPrivate(e.target.checked)} />
                  <span>
                    <span className="flex items-center gap-1.5 text-[12.5px] font-medium text-app-fg">
                      <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                      This repository is private
                    </span>
                    <span className="block text-[11.5px] text-app-muted mt-0.5">
                      Your servers fetch it with a deploy key over SSH. After creating the project you get the public key to add to GitHub or GitLab.
                    </span>
                  </span>
                </label>
                {isPrivate && (
                  <div className="pl-6 space-y-2" role="radiogroup" aria-label="Deploy key">
                    <label className="flex items-center gap-2 text-[12.5px] text-app-fg cursor-pointer">
                      <input type="radio" name="keyMode" checked={keyMode === 'generate'} onChange={() => setKeyMode('generate')} />
                      Generate a key for me (recommended)
                    </label>
                    <label className="flex items-center gap-2 text-[12.5px] text-app-fg cursor-pointer">
                      <input type="radio" name="keyMode" checked={keyMode === 'paste'} onChange={() => setKeyMode('paste')} />
                      Use my own private key
                    </label>
                    {keyMode === 'paste' && (
                      <div>
                        <textarea
                          rows={5}
                          spellCheck={false}
                          autoComplete="off"
                          value={ownKey}
                          onChange={(e) => setOwnKey(e.target.value)}
                          aria-label="Private key"
                          placeholder={'-----BEGIN OPENSSH PRIVATE KEY-----\n…\n-----END OPENSSH PRIVATE KEY-----'}
                          className="w-full px-3 py-2 bg-app-surface border border-app-line-strong rounded-[6px] text-[12px] font-mono text-app-fg outline-none focus:border-app-accent focus:ring-1 focus:ring-app-accent"
                        />
                        <p className="text-[11px] text-app-muted mt-1">No passphrase. Encrypted when saved and never shown again.</p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Project Public URL / Domain */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[12px] font-medium text-app-fg">
                    Project Public URL / Domain (Optional)
                  </label>
                  <span className="text-[11px] text-app-muted">
                    Saved in this browser, used for the Open site link
                  </span>
                </div>
                <div className="relative">
                  <Globe className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-app-muted" />
                  <input
                    type="url"
                    value={projectUrl}
                    onChange={(e) => setProjectUrl(e.target.value)}
                    placeholder="e.g. https://myproject.com or http://localhost/kensite"
                    className="w-full h-[36px] pl-8 pr-3 bg-app-surface border border-app-line-strong rounded-[6px] text-[13px] font-mono text-app-fg outline-none focus:border-app-accent focus:ring-1 focus:ring-app-accent"
                  />
                </div>
              </div>

              {/* Error Banner if any */}
              {submitError && (
                <div className="p-3.5 rounded-[6px] bg-app-err-soft border border-app-err/40 text-app-err text-[13px] flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{submitError}</span>
                </div>
              )}
            </div>

            {/* Form Footer */}
            <div className="px-4 sm:px-6 py-4 bg-app-surface border-t border-app-line flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => navigate('/projects')}
                className="justify-center h-[36px] px-3.5 rounded-[6px] bg-app-surface border border-app-line-strong hover:bg-app-raised text-app-fg text-[12px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Cancel</span>
              </button>
              <button
                type="button"
                onClick={handleCreateProject}
                disabled={isSubmitting}
                className="justify-center h-[36px] px-5 rounded-[6px] bg-app-accent hover:bg-app-accent active:bg-app-accent-hover text-app-accent-fg text-[12px] font-medium flex items-center gap-2 transition-colors shadow-xs cursor-pointer disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Creating Project...</span>
                  </>
                ) : (
                  <>
                    <Rocket className="w-3.5 h-3.5" />
                    <span>Create Project</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Sticky Project Blueprint & Readiness Checklist (4 cols) */}
        <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-6">
          {/* Project Blueprint Card */}
          <div className="bg-app-surface border border-app-line-strong rounded-[8px] p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-app-line">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-[4px] bg-app-accent text-app-accent-fg flex items-center justify-center">
                  <FwIcon className="w-3.5 h-3.5" />
                </div>
                <h3 className="font-bold text-[13px] text-app-fg">
                  Project Blueprint
                </h3>
              </div>
              <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${selectedFw.badgeColor}`}>
                {selectedFw.id.toUpperCase()}
              </span>
            </div>

            {/* Spec details */}
            <div className="space-y-3 text-[12px]">
              <div>
                <span className="text-[10px] font-mono uppercase text-app-muted block">PROJECT NAME</span>
                <span className="font-semibold text-app-fg break-all">{projectName || '—'}</span>
              </div>

              <div>
                <span className="text-[10px] font-mono uppercase text-app-muted block">SOURCE GIT REPO</span>
                <span className="font-mono text-[11px] text-app-fg break-all block truncate">
                  {repoUrl || 'Not configured'}
                </span>
              </div>

              <div>
                <span className="text-[10px] font-mono uppercase text-app-muted block">DEFAULT BRANCH</span>
                <span className="font-mono text-[11px] text-app-accent-text">
                  {defaultBranch || 'main'}
                </span>
              </div>
            </div>

            {/* Pipeline Readiness Checklist */}
            <div className="pt-3 border-t border-app-line space-y-2">
              <span className="text-[10px] font-mono uppercase text-app-muted font-bold block">
                READINESS CHECKLIST
              </span>
              <ul className="space-y-1.5 text-[11px]">
                <li className="flex items-center gap-2">
                  {projectName.trim() ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-app-ok" />
                  ) : (
                    <div className="w-3.5 h-3.5 rounded-full border border-app-line-strong" />
                  )}
                  <span className={projectName.trim() ? 'text-app-fg font-medium' : 'text-app-subtle'}>
                    Project name specified
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  {repoUrl.trim() ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-app-ok" />
                  ) : (
                    <div className="w-3.5 h-3.5 rounded-full border border-app-line-strong" />
                  )}
                  <span className={repoUrl.trim() ? 'text-app-fg font-medium' : 'text-app-subtle'}>
                    Git repository URL provided
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-app-ok" />
                  <span className="text-app-fg font-medium">
                    Stack blueprint: {selectedFw.name}
                  </span>
                </li>
              </ul>
            </div>

            {/* Primary Action Button */}
            <button
              type="button"
              onClick={handleCreateProject}
              disabled={isSubmitting}
              className="w-full h-[38px] rounded-[6px] bg-app-accent hover:bg-app-accent text-app-accent-fg text-[12px] font-medium flex items-center justify-center gap-1.5 transition-colors shadow-xs cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Creating Project...</span>
                </>
              ) : (
                <>
                  <Rocket className="w-3.5 h-3.5" />
                  <span>Create Project</span>
                </>
              )}
            </button>
          </div>

          {/* Quick Info Box */}
          <div className="p-4 rounded-[8px] bg-app-raised border border-app-line-strong text-[11px] text-app-muted space-y-1.5">
            <div className="flex items-center gap-1.5 text-app-fg font-medium">
              <Info className="w-3.5 h-3.5 text-app-accent-text" />
              <span>Project Setup</span>
            </div>
            <p>
              After you create the project, add a target on its page to choose the server and folder it deploys to.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
